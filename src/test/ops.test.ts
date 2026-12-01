import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as fake from './fakeFirestore'

vi.mock('firebase/firestore', () => fake)
vi.mock('../lib/firebase', () => ({ db: fake.db }))
vi.mock('../lib/db', () => ({
  scol: (sid: string, c: string) => fake.collection(fake.db, 'stores', sid, c),
  sdoc: (sid: string, c: string, id: string) => fake.doc(fake.db, 'stores', sid, c, id),
}))

import { createPurchase, createReturn, createSale, recordPayment, removeExpense, saveExpense } from '../lib/ops'
import { calcProfit } from '../lib/calc'
import type { Sale } from '../lib/types'

const S = 's1'
const P = (id: string) => `stores/${S}/products/${id}`
const cashTotal = () => {
  let t = 0
  fake.store.forEach((v, k) => { if (k.includes('/cashMoves/')) t += (v.type === 'in' ? 1 : -1) * (v.amount as number) })
  return Math.round(t * 100) / 100
}
const sales = () => [...fake.store.entries()].filter(([k]) => k.includes('/sales/')).map(([, v]) => v as unknown as Sale)

beforeEach(() => {
  fake.reset()
  fake.store.set(`stores/${S}`, { name: 'T', counters: { sale: 0, purchase: 0, payment: 0 } })
  fake.store.set(P('a'), { name: 'أرز', buy: 100, sell: 150, qty: 10, min: 2, unit: 'كغ' })
  fake.store.set(P('b'), { name: 'سكر', buy: 40, sell: 60, qty: 5, min: 1, unit: 'كغ' })
  fake.store.set(`stores/${S}/customers/c1`, { name: 'زبون', debt: 0 })
  fake.store.set(`stores/${S}/suppliers/v1`, { name: 'مورد', debt: 0 })
})

describe('البيع', () => {
  it('بيع نقدي: يخصم المخزون ويدخل الصندوق ويرقّم الفاتورة', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 3, price: 150 }, { productId: 'b', qty: 2, price: 60 }], discount: 20, method: 'cash', paid: 0 })
    expect(s.total).toBe(550); expect(s.number).toBe(1)
    expect(fake.get(P('a')).qty).toBe(7); expect(fake.get(P('b')).qty).toBe(3)
    expect(cashTotal()).toBe(550)
    expect(fake.get(`stores/${S}`).counters.sale).toBe(1)
  })
  it('بيع بالدين: يرفع دين الزبون ولا يدخل الصندوق', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(300); expect(cashTotal()).toBe(0)
  })
  it('دفع جزئي', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'partial', paid: 100, customer: { id: 'c1', name: 'زبون' } })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(200); expect(cashTotal()).toBe(100)
  })
  it('يرفض كمية أكبر من المخزون دون أي تغيير', async () => {
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 11, price: 150 }], discount: 0, method: 'cash', paid: 0 })).rejects.toThrow('غير كافية')
    expect(fake.get(P('a')).qty).toBe(10); expect(cashTotal()).toBe(0); expect(sales().length).toBe(0)
  })
  it('يرفض الدين بلا زبون ودفعة جزئية غير صالحة', async () => {
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 1, price: 150 }], discount: 0, method: 'credit', paid: 0 })).rejects.toThrow('الزبون')
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 1, price: 150 }], discount: 0, method: 'partial', paid: 150, customer: { id: 'c1', name: 'x' } })).rejects.toThrow('الجزئية')
  })
  it('يحفظ اسم الزبون ورقم هاتفه وعنوانه في الفاتورة ويسجّله عند الحفظ التلقائي', async () => {
    const s = await createSale(S, 'u', {
      items: [{ productId: 'a', qty: 1, price: 150 }],
      discount: 0,
      method: 'cash',
      paid: 0,
      customer: { name: 'أحمد ولد سالم', phone: '22113344', address: 'تفرغ زينة', saveToCustomers: true },
    })
    expect(s.customerName).toBe('أحمد ولد سالم')
    expect(s.customerPhone).toBe('22113344')
    expect(s.customerAddress).toBe('تفرغ زينة')
    expect(s.customerId).toBeTruthy()
    expect(fake.get(`stores/${S}/customers/${s.customerId}`).phone).toBe('22113344')
  })
  it('يقبل اسم الزبون دون رقم هاتف لأن الهاتف اختياري', async () => {
    const s = await createSale(S, 'u', {
      items: [{ productId: 'a', qty: 1, price: 150 }],
      discount: 0,
      method: 'cash',
      paid: 0,
      customer: { name: 'محمد محمود', saveToCustomers: true },
    })
    expect(s.customerName).toBe('محمد محمود')
    expect(s.customerPhone).toBeUndefined()
    expect(s.customerId).toBeTruthy()
    expect(fake.get(`stores/${S}/customers/${s.customerId}`).name).toBe('محمد محمود')
  })
})

describe('المشتريات', () => {
  it('يزيد المخزون ويحسب متوسط التكلفة المرجّح ودين المورد', async () => {
    await createPurchase(S, 'u', { supplier: { id: 'v1', name: 'مورد' }, items: [{ productId: 'a', qty: 10, price: 120 }], paid: 500 })
    expect(fake.get(P('a')).qty).toBe(20); expect(fake.get(P('a')).buy).toBe(110) // (10*100 + 10*120)/20
    expect(fake.get(`stores/${S}/suppliers/v1`).debt).toBe(700); expect(cashTotal()).toBe(-500)
  })
})

describe('الدفعات والديون', () => {
  it('تسديد زبون يخفض الدين ويدخل الصندوق، ويرفض الزيادة', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    await recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 100 })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(200); expect(cashTotal()).toBe(100)
    await expect(recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 250 })).rejects.toThrow('أكبر')
    await recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 200 })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(0)
  })
  it('دين جديد لا يحرّك الصندوق، وتسديد مورد يُخرج نقداً', async () => {
    await recordPayment(S, 'u', { kind: 'supplier', partyId: 'v1', type: 'debt', amount: 300 })
    expect(cashTotal()).toBe(0)
    await recordPayment(S, 'u', { kind: 'supplier', partyId: 'v1', type: 'payment', amount: 120 })
    expect(fake.get(`stores/${S}/suppliers/v1`).debt).toBe(180); expect(cashTotal()).toBe(-120)
  })
})

describe('المرتجعات والأرباح', () => {
  it('مرتجع من فاتورة آجلة: يعيد المخزون ويخفض الدين أولاً', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 4, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    await createReturn(S, 'u', s.id, [1])
    expect(fake.get(P('a')).qty).toBe(7); expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(450); expect(cashTotal()).toBe(0)
  })
  it('مرتجع من فاتورة نقدية: يخرج المبلغ من الصندوق، ولا يتجاوز الكمية المباعة', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'cash', paid: 0 })
    await createReturn(S, 'u', s.id, [1]); expect(cashTotal()).toBe(150)
    await expect(createReturn(S, 'u', s.id, [2])).rejects.toThrow('غير صالحة')
  })
  it('المرتجع مع خصم يُحتسب بنسبة الخصم', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 30, method: 'cash', paid: 0 }) // 270
    const r = await createReturn(S, 'u', s.id, [1]); expect(r.total).toBe(135)
  })
  it('الربح من تكلفة البضاعة الفعلية مع المرتجعات والمصاريف، والآجل يُعدّ إيراداً', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 4, price: 150 }], discount: 0, method: 'cash', paid: 0 })        // 600، تكلفة 400
    const s2 = await createSale(S, 'u', { items: [{ productId: 'b', qty: 2, price: 60 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'x' } }) // 120، تكلفة 80
    await createReturn(S, 'u', s2.id, [1]) // مرتجع 60، تكلفة 40
    const p = calcProfit(sales(), [{ category: 'الإيجار', amount: 50, date: '2026-11-01', createdAt: 1 }])
    expect(p.revenue).toBe(660); expect(p.cost).toBe(440); expect(p.gross).toBe(220); expect(p.net).toBe(170)
    expect(cashTotal()).toBe(600) // البيع الآجل لم يدخل الصندوق
  })
})

describe('المصاريف', () => {
  it('المصروف يخرج من الصندوق ويُلغى قيده عند الحذف أو يُعدَّل دون تكرار', async () => {
    await saveExpense(S, 'u', { category: 'الإيجار', amount: 300, date: '2026-11-01', createdAt: 1 }, 'e1')
    expect(cashTotal()).toBe(-300)
    await saveExpense(S, 'u', { category: 'الإيجار', amount: 350, date: '2026-11-01', createdAt: 1 }, 'e1')
    expect(cashTotal()).toBe(-350)
    await removeExpense(S, 'e1'); expect(cashTotal()).toBe(0)
  })
})
