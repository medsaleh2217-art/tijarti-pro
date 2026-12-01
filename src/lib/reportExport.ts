import { calcProfit, netSales, r2, saleCost, ymd } from './calc'
import { formatDate, formatDateTime, formatMoney, formatNum } from './format'
import type { CashMove, Expense, Party, Product, Sale, WithId } from './types'

export type ReportKind =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'profit'
  | 'expenses'
  | 'stock'
  | 'top'
  | 'stale'
  | 'cdebt'
  | 'sdebt'
  | 'cash'

export const FULL_REPORT_KINDS: ReportKind[] = [
  'weekly',
  'monthly',
  'profit',
  'expenses',
  'stock',
  'top',
  'stale',
  'sdebt',
  'cash',
]

export const REPORT_LABELS: Record<ReportKind, string> = {
  daily: 'مبيعات يومية',
  weekly: 'مبيعات أسبوعية',
  monthly: 'مبيعات شهرية',
  profit: 'الأرباح',
  expenses: 'المصاريف',
  stock: 'المخزون',
  top: 'الأكثر مبيعاً',
  stale: 'المنتجات الراكدة',
  cdebt: 'ديون الزبائن',
  sdebt: 'ديون الموردين',
  cash: 'حركة الصندوق',
}

export type ExportScope = 'today' | 'all' | 'range'

export interface ExportPeriod {
  scope: ExportScope
  from?: string
  to?: string
}

export interface ExportBounds {
  start: number | null
  end: number | null
  label: string
  fileTag: string
}

export function parseLocalDayStart(ymdStr: string): number {
  const [y, m, d] = ymdStr.split('-').map(Number)
  if (!y || !m || !d) return Number.NaN
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime()
}

export function parseLocalDayEnd(ymdStr: string): number {
  const [y, m, d] = ymdStr.split('-').map(Number)
  if (!y || !m || !d) return Number.NaN
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
}

export function resolveExportBounds(period: ExportPeriod, now = Date.now()): ExportBounds {
  if (period.scope === 'all') {
    return {
      start: null,
      end: null,
      label: 'جميع الأيام',
      fileTag: 'جميع-الأيام',
    }
  }

  if (period.scope === 'today') {
    const today = ymd(now)
    return {
      start: parseLocalDayStart(today),
      end: parseLocalDayEnd(today),
      label: `اليوم فقط (${today})`,
      fileTag: `اليوم-${today}`,
    }
  }

  const from = period.from?.trim() || ymd(now)
  const to = period.to?.trim() || from
  const start = parseLocalDayStart(from)
  const end = parseLocalDayEnd(to)
  if (Number.isNaN(start) || Number.isNaN(end)) {
    throw new Error('يرجى تحديد تاريخ صحيح للفترة')
  }
  if (start > end) {
    throw new Error('تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية')
  }
  return {
    start,
    end,
    label: from === to ? from : `${from} → ${to}`,
    fileTag: from === to ? from : `${from}_${to}`,
  }
}

export function filterByBounds<T>(items: T[], getTs: (item: T) => number, bounds: Pick<ExportBounds, 'start' | 'end'>): T[] {
  if (bounds.start === null || bounds.end === null) return items
  const { start, end } = bounds
  return items.filter((item) => {
    const t = getTs(item)
    return Number.isFinite(t) && t >= start && t <= end
  })
}

export function buildReportTable({
  rep,
  sales,
  expenses,
  products,
  customers,
  suppliers,
  cash,
  period,
  currency,
  now = Date.now(),
}: {
  rep: ReportKind
  sales: Sale[]
  expenses: Expense[]
  products: WithId<Product>[]
  customers: Party[]
  suppliers: Party[]
  cash: CashMove[]
  period: ExportPeriod
  currency: string
  now?: number
}): { head: string[]; rows: string[][]; bounds: ExportBounds } {
  const bounds = resolveExportBounds(period, now)
  const S = filterByBounds(sales, (s) => s.createdAt, bounds)
  const E = filterByBounds(expenses, (e) => parseLocalDayStart(e.date), bounds)
  const M = (n: number) => formatMoney(n, currency)

  const group = (keyOf: (t: number) => string) => {
    const m = new Map<string, { n: number; total: number; profit: number }>()
    S.forEach((s) => {
      const k = keyOf(s.createdAt)
      const r = m.get(k) ?? { n: 0, total: 0, profit: 0 }
      r.n++
      r.total += netSales(s)
      r.profit += netSales(s) - saleCost(s)
      m.set(k, r)
    })
    return [...m.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([k, r]) => [k, String(r.n), M(r2(r.total)), M(r2(r.profit))])
  }

  switch (rep) {
    case 'daily':
      return { bounds, head: ['اليوم', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'], rows: group((t) => ymd(t)) }
    case 'weekly':
      return {
        bounds,
        head: ['بداية الأسبوع', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'],
        rows: group((t) => {
          const d = new Date(t)
          d.setDate(d.getDate() - ((d.getDay() + 1) % 7))
          return ymd(d)
        }),
      }
    case 'monthly':
      return { bounds, head: ['الشهر', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'], rows: group((t) => ymd(t).slice(0, 7)) }
    case 'profit': {
      const p = calcProfit(S, E)
      const credit = r2(S.reduce((a, s) => a + s.remaining, 0))
      return {
        bounds,
        head: ['البند', 'القيمة'],
        rows: [
          ['إجمالي المبيعات (قبل الخصم)', M(r2(S.reduce((a, s) => a + s.subtotal, 0)))],
          ['الخصومات', M(r2(S.reduce((a, s) => a + s.discount, 0)))],
          ['المرتجعات', M(r2(S.reduce((a, s) => a + (s.returnedTotal ?? 0), 0)))],
          ['صافي المبيعات', M(p.revenue)],
          ['تكلفة البضائع المباعة', M(p.cost)],
          ['الربح الإجمالي', M(p.gross)],
          ['المصاريف التشغيلية', M(p.exp)],
          ['صافي الربح', M(p.net)],
          ['منها مبيعات آجلة غير محصَّلة بعد (ليست نقداً)', M(credit)],
        ],
      }
    }
    case 'expenses': {
      const m = new Map<string, number>()
      E.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount))
      return {
        bounds,
        head: ['التصنيف', 'الإجمالي'],
        rows: [...m.entries()].map(([k, v]) => [k, M(v)]).concat([['المجموع', M(r2(E.reduce((a, e) => a + e.amount, 0)))]]),
      }
    }
    case 'stock':
      return {
        bounds,
        head: ['المنتج', 'الكمية', 'سعر الشراء', 'قيمة المخزون'],
        rows: products.map((p) => [p.name, `${formatNum(p.qty)} ${p.unit}`, M(p.buy), M(r2(Math.max(0, p.qty) * p.buy))]),
      }
    case 'top': {
      const m = new Map<string, { q: number; t: number }>()
      S.forEach((s) =>
        s.items.forEach((i) => {
          const q = i.qty - (i.returned ?? 0)
          const r = m.get(i.name) ?? { q: 0, t: 0 }
          r.q += q
          r.t += q * i.price
          m.set(i.name, r)
        }),
      )
      return {
        bounds,
        head: ['المنتج', 'الكمية المباعة', 'قيمة المبيعات'],
        rows: [...m.entries()].sort((a, b) => b[1].q - a[1].q).map(([k, r]) => [k, formatNum(r.q), M(r2(r.t))]),
      }
    }
    case 'stale': {
      const last = new Map<string, number>()
      sales.forEach((s) => s.items.forEach((i) => last.set(i.productId, Math.max(last.get(i.productId) ?? 0, s.createdAt))))
      const cutoff = now - 30 * 86400000
      return {
        bounds,
        head: ['المنتج', 'الكمية', 'آخر بيع', 'قيمة راكدة'],
        rows: products
          .filter((p) => p.qty > 0 && (last.get(p.id) ?? p.createdAt) < cutoff)
          .map((p) => [p.name, formatNum(p.qty), last.get(p.id) ? formatDate(last.get(p.id)!) : 'لم يُبَع قط', M(r2(p.qty * p.buy))]),
      }
    }
    case 'cdebt':
      return {
        bounds,
        head: ['الزبون', 'الهاتف', 'الدين'],
        rows: customers.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt).map((c) => [c.name, c.phone ?? '—', M(c.debt)]),
      }
    case 'sdebt':
      return {
        bounds,
        head: ['المورد', 'الهاتف', 'المستحق'],
        rows: suppliers.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt).map((c) => [c.name, c.phone ?? '—', M(c.debt)]),
      }
    case 'cash': {
      const C = filterByBounds(cash, (m) => m.createdAt, bounds)
      return {
        bounds,
        head: ['التاريخ', 'السبب', 'داخل', 'خارج'],
        rows: C.map((m) => [formatDateTime(m.createdAt), m.reason, m.type === 'in' ? M(m.amount) : '', m.type === 'out' ? M(m.amount) : '']),
      }
    }
  }
}
