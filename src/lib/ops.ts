import { addDoc, collection, deleteDoc, doc, runTransaction, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { scol, sdoc } from './db'
import { r2 } from './calc'
import type { CashMove, Expense, Party, Payment, Product, Purchase, PurchaseItem, ReturnDoc, Sale, SaleItem, StoreDoc } from './types'

const fail = (m: string): never => { throw new Error(m) }
const clip = (s: string, max: number) => s.trim().slice(0, max)

// ───────────── البيع ─────────────
export interface SaleInput {
  items: { productId: string; qty: number; price: number }[]
  discount: number
  method: 'cash' | 'credit' | 'partial'
  paid: number
  customer?: { id?: string; name: string; phone?: string; address?: string; saveToCustomers?: boolean }
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

export async function createSale(sid: string, by: string, p: SaleInput) {
  if (!p.items.length) fail('السلة فارغة')
  if (p.method !== 'cash' && (!p.customer || (!p.customer.id && !p.customer.name.trim()))) fail('اختر الزبون للبيع بالدين أو الدفع الجزئي')
  const actor = clip(by || 'user', 120) || 'user'
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    if (!st.exists()) return fail('المتجر غير موجود')
    const prods = await Promise.all(p.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const custRef = p.customer?.id ? sdoc(sid, 'customers', p.customer.id) : null
    const custSnap = custRef ? await tx.get(custRef) : null
    if (custRef && (!custSnap || !custSnap.exists())) return fail('الزبون غير موجود')

    const items: SaleItem[] = p.items.map((i, k) => {
      const snap = prods[k]
      if (!snap.exists()) return fail('منتج غير موجود')
      const pr = snap.data() as Product
      const qty = num(i.qty, 0)
      const price = num(i.price, -1)
      const curQty = num(pr.qty, 0)
      const buyCost = Math.max(0, num(pr.buy, 0))
      if (!(qty > 0) || price < 0) fail(`كمية أو سعر غير صالح: ${pr.name}`)
      if (curQty < qty) fail(`الكمية غير كافية: ${pr.name} (المتوفر ${curQty})`)
      return { productId: i.productId, name: pr.name, qty, price, cost: buyCost }
    })
    const subtotal = r2(items.reduce((a, i) => a + i.qty * i.price, 0))
    const discount = Math.min(Math.max(0, num(p.discount, 0)), subtotal)
    const total = r2(subtotal - discount)
    let paid = p.method === 'cash' ? total : p.method === 'credit' ? 0 : r2(Math.max(0, num(p.paid, 0)))
    if (p.method === 'partial' && !(paid > 0 && paid < total)) fail('الدفعة الجزئية يجب أن تكون أكبر من 0 وأقل من الإجمالي')
    paid = Math.min(paid, total)
    const remaining = r2(total - paid)
    const storeData = st.data() as StoreDoc
    const counters = storeData.counters ?? {}
    const number = num(counters.sale, 0) + 1
    const now = Date.now()

    const existingCust = custSnap?.data() as Party | undefined
    const customerName = clip(p.customer?.name || existingCust?.name || '', 120)
    const customerPhone = clip(p.customer?.phone || existingCust?.phone || '', 40)
    const customerAddress = clip(p.customer?.address || existingCust?.address || '', 250)

    let resolvedCustomerId = p.customer?.id
    if (!resolvedCustomerId && customerName && (p.method !== 'cash' || p.customer?.saveToCustomers)) {
      const newCustRef = doc(scol(sid, 'customers'))
      resolvedCustomerId = newCustRef.id
      const partyDoc: Party = {
        name: customerName,
        ...(customerPhone ? { phone: customerPhone } : {}),
        ...(customerAddress ? { address: customerAddress } : {}),
        debt: remaining,
        createdAt: now,
      }
      tx.set(newCustRef, partyDoc)
    }

    const ref = doc(scol(sid, 'sales'))
    const sale: Sale = {
      number, items, subtotal, discount, total, paid, remaining, method: p.method, createdAt: now, by: actor,
      ...(resolvedCustomerId ? { customerId: resolvedCustomerId } : {}),
      ...(customerName ? { customerName } : {}),
      ...(customerPhone ? { customerPhone } : {}),
      ...(customerAddress ? { customerAddress } : {}),
    }
    tx.update(storeRef, { counters: { ...counters, sale: number } })
    items.forEach((i, k) => {
      const pr = prods[k].data() as Product
      tx.update(prods[k].ref, { qty: r2(Math.max(0, num(pr.qty, 0) - i.qty)) })
    })
    tx.set(ref, sale)
    if (custRef && custSnap && existingCust) {
      const curDebt = Math.max(0, num(existingCust.debt, 0))
      const patch: Record<string, unknown> = {}
      if (remaining > 0) patch.debt = r2(curDebt + remaining)
      if (customerPhone && customerPhone !== (existingCust.phone ?? '')) patch.phone = customerPhone
      if (customerAddress && customerAddress !== (existingCust.address ?? '')) patch.address = customerAddress
      if (Object.keys(patch).length > 0) tx.update(custRef, patch)
    }
    if (paid > 0) {
      const cm: CashMove = {
        type: 'in', amount: paid,
        reason: clip(`بيع فاتورة S-${String(number).padStart(4, '0')}`, 240),
        kind: 'sale', createdAt: sale.createdAt, by: actor,
      }
      tx.set(sdoc(sid, 'cashMoves', `sale_${ref.id}`), cm)
    }
    return { ...sale, id: ref.id }
  })
}

// ───────────── المشتريات ─────────────
export interface PurchaseInput {
  supplier: { id: string; name: string }
  items: { productId: string; qty: number; price: number }[]
  paid: number
}

export async function createPurchase(sid: string, by: string, p: PurchaseInput) {
  if (!p.items.length) fail('أضف منتجاً واحداً على الأقل')
  const actor = clip(by || 'user', 120) || 'user'
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    if (!st.exists()) return fail('المتجر غير موجود')
    const supRef = sdoc(sid, 'suppliers', p.supplier.id)
    const supSnap = await tx.get(supRef)
    if (!supSnap.exists()) return fail('المورد غير موجود')
    const prods = await Promise.all(p.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const items: PurchaseItem[] = p.items.map((i, k) => {
      const snap = prods[k]
      if (!snap.exists()) return fail('منتج غير موجود')
      const qty = num(i.qty, 0)
      const price = num(i.price, -1)
      if (!(qty > 0) || price < 0) fail('كمية أو سعر غير صالح')
      return { productId: i.productId, name: (snap.data() as Product).name, qty, price }
    })
    const total = r2(items.reduce((a, i) => a + i.qty * i.price, 0))
    const paid = Math.min(Math.max(0, r2(num(p.paid, 0))), total)
    const remaining = r2(total - paid)
    const storeData = st.data() as StoreDoc
    const counters = storeData.counters ?? {}
    const number = num(counters.purchase, 0) + 1
    const ref = doc(scol(sid, 'purchases'))
    const supData = supSnap.data() as Party
    const supplierPhone = clip(supData.phone || '', 40)
    const supplierAddress = clip(supData.address || '', 250)
    const purchase: Purchase = {
      number, items, total, paid, remaining, supplierId: p.supplier.id, supplierName: clip(p.supplier.name, 120),
      ...(supplierPhone ? { supplierPhone } : {}),
      ...(supplierAddress ? { supplierAddress } : {}),
      createdAt: Date.now(), by: actor,
    }
    tx.update(storeRef, { counters: { ...counters, purchase: number } })
    items.forEach((i, k) => {
      const pr = prods[k].data() as Product
      const q0 = Math.max(0, num(pr.qty, 0))
      const buy0 = Math.max(0, num(pr.buy, 0))
      const avg = q0 + i.qty > 0 ? r2((q0 * buy0 + i.qty * i.price) / (q0 + i.qty)) : i.price // متوسط التكلفة المرجّح
      tx.update(prods[k].ref, { qty: r2(q0 + i.qty), buy: avg })
    })
    tx.set(ref, purchase)
    if (remaining > 0) {
      const curDebt = Math.max(0, num((supSnap.data() as Party).debt, 0))
      tx.update(supRef, { debt: r2(curDebt + remaining) })
    }
    if (paid > 0) {
      const cm: CashMove = {
        type: 'out', amount: paid,
        reason: clip(`شراء فاتورة P-${String(number).padStart(4, '0')}`, 240),
        kind: 'purchase', createdAt: purchase.createdAt, by: actor,
      }
      tx.set(sdoc(sid, 'cashMoves', `purchase_${ref.id}`), cm)
    }
    return { ...purchase, id: ref.id }
  })
}

// ───────────── الدفعات والديون ─────────────
export interface PaymentInput {
  kind: 'customer' | 'supplier'
  partyId: string
  type: 'payment' | 'debt'
  amount: number
  note?: string
}

export async function recordPayment(sid: string, by: string, p: PaymentInput) {
  const amount = r2(p.amount)
  if (!(amount > 0)) fail('المبلغ غير صالح')
  const col = p.kind === 'customer' ? 'customers' : 'suppliers'
  const actor = clip(by || 'user', 120) || 'user'
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    if (!st.exists()) return fail('المتجر غير موجود')
    const partySnap = await tx.get(sdoc(sid, col, p.partyId))
    if (!partySnap.exists()) return fail('الجهة غير موجودة')
    const party = partySnap.data() as Party
    if (p.type === 'payment' && amount > r2(party.debt)) fail(`المبلغ أكبر من الدين المتبقي (${party.debt})`)
    const balanceAfter = r2(Math.max(0, p.type === 'payment' ? party.debt - amount : party.debt + amount))
    const storeData = st.data() as StoreDoc
    const counters = storeData.counters ?? {}
    const number = (counters.payment ?? 0) + 1
    const ref = doc(scol(sid, 'payments'))
    const partyPhone = clip(party.phone || '', 40)
    const partyAddress = clip(party.address || '', 250)
    const pay: Payment = {
      number, type: p.type, kind: p.kind, partyId: p.partyId, partyName: clip(party.name, 120),
      ...(partyPhone ? { partyPhone } : {}),
      ...(partyAddress ? { partyAddress } : {}),
      amount, balanceAfter,
      createdAt: Date.now(), by: actor, ...(p.note ? { note: clip(p.note, 300) } : {}),
    }
    tx.update(storeRef, { counters: { ...counters, payment: number } })
    tx.update(partySnap.ref, { debt: balanceAfter })
    tx.set(ref, pay)
    if (p.type === 'payment') {
      const cm: CashMove = {
        type: p.kind === 'customer' ? 'in' : 'out', amount,
        reason: clip(p.kind === 'customer' ? `تسديد من الزبون ${party.name}` : `تسديد للمورد ${party.name}`, 240),
        kind: 'payment', createdAt: pay.createdAt, by: actor,
      }
      tx.set(sdoc(sid, 'cashMoves', `pay_${ref.id}`), cm)
    }
    return { ...pay, id: ref.id }
  })
}

// ───────────── المرتجعات ─────────────
export async function createReturn(sid: string, by: string, saleId: string, qtys: number[]) {
  const actor = clip(by || 'user', 120) || 'user'
  return runTransaction(db, async (tx) => {
    const saleRef = sdoc(sid, 'sales', saleId)
    const saleSnap = await tx.get(saleRef)
    if (!saleSnap.exists()) return fail('الفاتورة غير موجودة')
    const sale = saleSnap.data() as Sale
    const prods = await Promise.all(sale.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const custRef = sale.customerId ? sdoc(sid, 'customers', sale.customerId) : null
    const custSnap = custRef ? await tx.get(custRef) : null
    const ratio = sale.subtotal > 0 ? sale.total / sale.subtotal : 1
    const returned: SaleItem[] = []
    let refund = 0, cost = 0
    const newItems = sale.items.map((i, k) => {
      const q = qtys[k] || 0
      if (q < 0 || q > i.qty - (i.returned ?? 0)) fail(`كمية المرتجع غير صالحة: ${i.name}`)
      if (q > 0) {
        returned.push({ ...i, qty: q })
        refund += i.price * q * ratio
        cost += i.cost * q
      }
      return { ...i, returned: (i.returned ?? 0) + q }
    })
    if (!returned.length) fail('حدد كمية مرتجع واحدة على الأقل')
    refund = r2(refund); cost = r2(cost)
    const debtLeft = r2(sale.remaining - (sale.debtCredited ?? 0))
    const debtReduction = sale.customerId && debtLeft > 0 ? Math.min(refund, debtLeft) : 0
    const cashRefund = r2(refund - debtReduction)
    const ref = doc(scol(sid, 'returns'))
    const ret: ReturnDoc = {
      saleId, saleNumber: sale.number, items: returned, total: refund, cost, debtReduction, cashRefund,
      createdAt: Date.now(), by: actor, ...(sale.customerId ? { customerId: sale.customerId } : {}),
    }
    tx.update(saleRef, {
      items: newItems, returnedTotal: r2((sale.returnedTotal ?? 0) + refund),
      returnedCost: r2((sale.returnedCost ?? 0) + cost), debtCredited: r2((sale.debtCredited ?? 0) + debtReduction),
    })
    newItems.forEach((_, k) => {
      const q = qtys[k] || 0
      if (q > 0 && prods[k].exists()) {
        const pr = prods[k].data() as Product
        tx.update(prods[k].ref, { qty: r2(Math.max(0, pr.qty + q)) })
      }
    })
    if (debtReduction > 0 && custRef && custSnap && custSnap.exists()) {
      const curDebt = (custSnap.data() as Party).debt ?? 0
      tx.update(custRef, { debt: r2(Math.max(0, curDebt - debtReduction)) })
    }
    tx.set(ref, ret)
    if (cashRefund > 0) {
      const cm: CashMove = {
        type: 'out', amount: cashRefund,
        reason: clip(`مرتجع فاتورة S-${String(sale.number).padStart(4, '0')}`, 240),
        kind: 'return', createdAt: ret.createdAt, by: actor,
      }
      tx.set(sdoc(sid, 'cashMoves', `ret_${ref.id}`), cm)
    }
    return { ...ret, id: ref.id }
  })
}

// ───────────── المصاريف ─────────────
const expenseMove = (e: Expense, by: string): CashMove => ({
  type: 'out', amount: e.amount,
  reason: clip(`مصروف: ${e.category}${e.description ? ' - ' + e.description : ''}`, 240),
  kind: 'expense', createdAt: e.createdAt, by: clip(by || 'user', 120) || 'user',
})

export async function saveExpense(sid: string, by: string, e: Expense, id?: string) {
  const ref = id ? sdoc(sid, 'expenses', id) : doc(scol(sid, 'expenses'))
  const b = writeBatch(db)
  b.set(ref, e)
  b.set(sdoc(sid, 'cashMoves', `exp_${ref.id}`), expenseMove(e, by))
  await b.commit()
}

export async function removeExpense(sid: string, id: string) {
  const b = writeBatch(db)
  b.delete(sdoc(sid, 'expenses', id))
  b.delete(sdoc(sid, 'cashMoves', `exp_${id}`))
  await b.commit()
}

export async function addCashMove(sid: string, by: string, m: Pick<CashMove, 'type' | 'amount' | 'reason'> & { kind?: string }) {
  await addDoc(collection(db, 'stores', sid, 'cashMoves'), {
    kind: clip(m.kind ?? 'manual', 40) || 'manual',
    type: m.type,
    amount: r2(m.amount),
    reason: clip(m.reason, 240),
    createdAt: Date.now(),
    by: clip(by || 'user', 120) || 'user',
  } satisfies CashMove)
}

export const deleteDocById = (sid: string, col: string, id: string) => deleteDoc(sdoc(sid, col, id))
