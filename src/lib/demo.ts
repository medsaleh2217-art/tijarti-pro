import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { scol, sdoc } from './db'
import { DAY, r2, ymd } from './calc'
import type { CashMove, Expense, Party, Product, Sale } from './types'

const DEMO_COLS = ['sales', 'cashMoves', 'expenses', 'customers', 'suppliers', 'products']

// بيانات تجريبية مُعلَّمة demo:true — تُحذف بضغطة واحدة دون المساس بالبيانات الحقيقية
export async function loadDemo(sid: string, by: string, opts?: { includeSuppliers?: boolean }) {
  const actor = (by || 'user').trim().slice(0, 120) || 'user'
  const includeSuppliers = opts?.includeSuppliers !== false
  const now = Date.now()
  const prods: [string, string, number, number, number, number, string][] = [
    ['أرز (كيس 25 كغ)', 'مواد غذائية', 900, 1050, 40, 10, 'كيس'], ['سكر (كغ)', 'مواد غذائية', 45, 55, 120, 30, 'كغ'],
    ['زيت (لتر)', 'مواد غذائية', 70, 85, 60, 15, 'لتر'], ['شاي أخضر (علبة)', 'مشروبات', 30, 40, 80, 20, 'علبة'],
    ['صابون', 'منظفات', 15, 25, 100, 25, 'قطعة'], ['حليب مسحوق', 'مواد غذائية', 120, 150, 8, 10, 'علبة'],
    ['معجون أسنان', 'عناية', 35, 50, 45, 10, 'قطعة'], ['مياه معدنية (حزمة)', 'مشروبات', 90, 120, 30, 10, 'حزمة'],
  ]
  const ids = prods.map(() => doc(scol(sid, 'products')).id)
  const qty = prods.map((p) => p[4])
  const custIds = [doc(scol(sid, 'customers')).id, doc(scol(sid, 'customers')).id, doc(scol(sid, 'customers')).id]
  const custDebt = [0, 0, 0]
  const sales: { id: string; s: Sale }[] = []
  const cash: { id: string; m: CashMove }[] = []
  const names = ['أحمد (تجريبي)', 'فاطمة (تجريبي)', 'سيدي (تجريبي)']

  for (let i = 0; i < 14; i++) {
    const at = now - (13 - i) * DAY * 0.7 - (i % 5) * 3600000
    const lines = [(i * 3) % 8, (i * 5 + 1) % 8].filter((v, k, a) => a.indexOf(v) === k)
    const items = lines.map((pi) => {
      const q = 1 + (i % 3)
      qty[pi] = Math.max(0, qty[pi] - q)
      return { productId: ids[pi], name: prods[pi][0], qty: q, price: prods[pi][3], cost: prods[pi][2] }
    })
    const subtotal = r2(items.reduce((a, x) => a + x.qty * x.price, 0))
    const discount = i % 4 === 0 ? 10 : 0
    const total = subtotal - discount
    const onCredit = i % 5 === 2
    const c = i % 3
    const paid = onCredit ? r2(total / 2) : total
    const remaining = r2(total - paid)
    if (onCredit) custDebt[c] += remaining
    const id = doc(scol(sid, 'sales')).id
    sales.push({ id, s: { demo: true, number: 900000 + i, items, subtotal, discount, total, paid, remaining, method: onCredit ? 'partial' : 'cash', createdAt: at, by: actor, ...(onCredit ? { customerId: custIds[c], customerName: names[c] } : {}) } })
    cash.push({ id: `sale_${id}`, m: { demo: true, type: 'in', amount: paid, reason: 'بيع تجريبي', kind: 'sale', createdAt: at, by: actor } })
  }

  const ops: { ref: ReturnType<typeof doc>; data: Record<string, unknown> }[] = []
  prods.forEach((p, i) => ops.push({ ref: doc(scol(sid, 'products'), ids[i]), data: { name: p[0], category: p[1], buy: p[2], sell: p[3], qty: qty[i], min: p[5], unit: p[6], demo: true, createdAt: now - i } satisfies Product }))
  names.forEach((n, i) => ops.push({ ref: doc(scol(sid, 'customers'), custIds[i]), data: { name: n, phone: `2222000${i}0`, debt: r2(custDebt[i]), demo: true, createdAt: now - i } satisfies Party }))
  if (includeSuppliers) {
    ;['مورد الجملة (تجريبي)', 'شركة التوزيع (تجريبي)'].forEach((n, i) => ops.push({ ref: doc(scol(sid, 'suppliers')), data: { name: n, debt: 0, demo: true, createdAt: now - i } satisfies Party }))
  }
  sales.forEach(({ id, s }) => ops.push({ ref: doc(scol(sid, 'sales'), id), data: s as unknown as Record<string, unknown> }))
  cash.forEach(({ id, m }) => ops.push({ ref: doc(scol(sid, 'cashMoves'), id), data: m as unknown as Record<string, unknown> }))
  const exps: [string, number][] = [['الإيجار', 3000], ['الكهرباء', 450], ['النقل', 200]]
  exps.forEach(([category, amount], i) => {
    const eid = doc(scol(sid, 'expenses')).id
    const at = now - i * 4 * DAY
    ops.push({ ref: doc(scol(sid, 'expenses'), eid), data: { category, amount, description: 'مصروف تجريبي', date: ymd(at), createdAt: at, demo: true } satisfies Expense })
    ops.push({ ref: doc(scol(sid, 'cashMoves'), `exp_${eid}`), data: { demo: true, type: 'out', amount, reason: `مصروف: ${category}`, kind: 'expense', createdAt: at, by: actor } satisfies CashMove })
  })
  for (let i = 0; i < ops.length; i += 5) {
    const b = writeBatch(db)
    ops.slice(i, i + 5).forEach((o) => b.set(o.ref, o.data))
    await b.commit()
  }
}

export async function clearDemo(sid: string) {
  for (const c of DEMO_COLS) {
    const snap = await getDocs(query(collection(db, 'stores', sid, c), where('demo', '==', true)))
    for (let i = 0; i < snap.docs.length; i += 5) {
      const b = writeBatch(db)
      snap.docs.slice(i, i + 5).forEach((d) => b.delete(sdoc(sid, c, d.id)))
      await b.commit()
    }
  }
}

export async function hasDemo(sid: string) {
  const s = await getDocs(query(collection(db, 'stores', sid, 'products'), where('demo', '==', true)))
  return !s.empty
}
