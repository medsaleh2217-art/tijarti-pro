import type { Expense, Product, Sale, WithId } from './types'

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const DAY = 86400000

export const ymd = (ts: number | Date) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const startOfDay = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
export const startOfMonth = (ts: number) => { const d = new Date(ts); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime() }

export const netSales = (s: Sale) => s.total - (s.returnedTotal ?? 0)
export const saleCost = (s: Sale) => s.items.reduce((a, i) => a + i.qty * i.cost, 0) - (s.returnedCost ?? 0)

// الربح = صافي المبيعات − تكلفة البضاعة المباعة فعلياً − المصاريف التشغيلية
// (المبيعات الآجلة تُحتسب إيراداً، لكنها لا تدخل الصندوق إلا عند السداد)
export function calcProfit(sales: Sale[], expenses: Expense[]) {
  const revenue = r2(sales.reduce((a, s) => a + netSales(s), 0))
  const cost = r2(sales.reduce((a, s) => a + saleCost(s), 0))
  const exp = r2(expenses.reduce((a, e) => a + e.amount, 0))
  const gross = r2(revenue - cost)
  return { revenue, cost, gross, exp, net: r2(gross - exp) }
}

export function stockAlerts(products: WithId<Product>[]) {
  const now = Date.now()
  const out = products.filter((p) => p.qty <= 0)
  const low = products.filter((p) => p.qty > 0 && p.qty <= p.min)
  const expiring = products.filter((p) => p.expiry && new Date(p.expiry).getTime() - now <= 30 * DAY)
  return { out, low, expiring }
}
