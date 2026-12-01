import { describe, expect, it } from 'vitest'
import { buildReportTable, filterByBounds, parseLocalDayEnd, parseLocalDayStart, resolveExportBounds } from '../lib/reportExport'
import type { CashMove, Expense, Party, Product, Sale, WithId } from '../lib/types'

const NOV_29_NOON = new Date(2026, 10, 29, 12, 0, 0).getTime()
const NOV_28_NOON = new Date(2026, 10, 28, 12, 0, 0).getTime()
const NOV_10_NOON = new Date(2026, 10, 10, 12, 0, 0).getTime()

const makeSale = (number: number, createdAt: number, total: number): Sale => ({
  number,
  items: [{ productId: 'p1', name: 'شاي', qty: 1, price: total, cost: 100 }],
  subtotal: total,
  discount: 0,
  total,
  paid: total,
  remaining: 0,
  method: 'cash',
  createdAt,
  by: 'owner',
})

describe('resolveExportBounds & filterByBounds', () => {
  it('resolves today only in local time boundaries', () => {
    const bounds = resolveExportBounds({ scope: 'today' }, NOV_29_NOON)
    expect(bounds.label).toBe('اليوم فقط (2026-11-29)')
    expect(bounds.fileTag).toBe('اليوم-2026-11-29')
    expect(bounds.start).toBe(parseLocalDayStart('2026-11-29'))
    expect(bounds.end).toBe(parseLocalDayEnd('2026-11-29'))

    const items = [{ ts: NOV_10_NOON }, { ts: NOV_28_NOON }, { ts: NOV_29_NOON }]
    expect(filterByBounds(items, (x) => x.ts, bounds)).toEqual([{ ts: NOV_29_NOON }])
  })

  it('resolves all days with null bounds and returns every item', () => {
    const bounds = resolveExportBounds({ scope: 'all' }, NOV_29_NOON)
    expect(bounds.start).toBeNull()
    expect(bounds.end).toBeNull()
    expect(bounds.label).toBe('جميع الأيام')

    const items = [{ ts: NOV_10_NOON }, { ts: NOV_28_NOON }, { ts: NOV_29_NOON }]
    expect(filterByBounds(items, (x) => x.ts, bounds)).toHaveLength(3)
  })

  it('resolves custom range and rejects inverted start/end dates', () => {
    const bounds = resolveExportBounds({ scope: 'range', from: '2026-11-20', to: '2026-11-29' }, NOV_29_NOON)
    expect(bounds.label).toBe('2026-11-20 → 2026-11-29')
    expect(bounds.fileTag).toBe('2026-11-20_2026-11-29')
    expect(filterByBounds([{ ts: NOV_10_NOON }, { ts: NOV_28_NOON }, { ts: NOV_29_NOON }], (x) => x.ts, bounds)).toHaveLength(2)

    expect(() => resolveExportBounds({ scope: 'range', from: '2026-11-30', to: '2026-11-20' }, NOV_29_NOON)).toThrow()
  })
})

describe('buildReportTable', () => {
  const sales: Sale[] = [
    makeSale(1, NOV_10_NOON, 300),
    makeSale(2, NOV_28_NOON, 500),
    makeSale(3, NOV_29_NOON, 700),
  ]
  const expenses: Expense[] = [
    { category: 'إيجار', amount: 50, date: '2026-11-10', createdAt: NOV_10_NOON },
    { category: 'كهرباء', amount: 80, date: '2026-11-29', createdAt: NOV_29_NOON },
  ]
  const cash: CashMove[] = [
    { type: 'in', amount: 300, reason: 'بيع 1', kind: 'sale', createdAt: NOV_10_NOON, by: 'owner' },
    { type: 'in', amount: 700, reason: 'بيع 3', kind: 'sale', createdAt: NOV_29_NOON, by: 'owner' },
  ]
  const products: WithId<Product>[] = []
  const customers: Party[] = []
  const suppliers: Party[] = []

  it('builds daily report rows scoped to today only vs all days vs custom range', () => {
    const todayTbl = buildReportTable({ rep: 'daily', sales, expenses, products, customers, suppliers, cash, period: { scope: 'today' }, currency: 'MRU', now: NOV_29_NOON })
    expect(todayTbl.rows).toHaveLength(1)
    expect(todayTbl.rows[0][0]).toBe('2026-11-29')

    const allTbl = buildReportTable({ rep: 'daily', sales, expenses, products, customers, suppliers, cash, period: { scope: 'all' }, currency: 'MRU', now: NOV_29_NOON })
    expect(allTbl.rows).toHaveLength(3)

    const rangeTbl = buildReportTable({ rep: 'daily', sales, expenses, products, customers, suppliers, cash, period: { scope: 'range', from: '2026-11-28', to: '2026-11-29' }, currency: 'MRU', now: NOV_29_NOON })
    expect(rangeTbl.rows.map((r) => r[0])).toEqual(['2026-11-29', '2026-11-28'])
  })

  it('scopes expenses and cash movements accurately by period', () => {
    const todayExp = buildReportTable({ rep: 'expenses', sales, expenses, products, customers, suppliers, cash, period: { scope: 'today' }, currency: 'MRU', now: NOV_29_NOON })
    expect(todayExp.rows.some((r) => r[0] === 'كهرباء')).toBe(true)
    expect(todayExp.rows.some((r) => r[0] === 'إيجار')).toBe(false)

    const allCash = buildReportTable({ rep: 'cash', sales, expenses, products, customers, suppliers, cash, period: { scope: 'all' }, currency: 'MRU', now: NOV_29_NOON })
    expect(allCash.rows).toHaveLength(2)
  })
})
