import { describe, expect, it } from 'vitest'
import { buildDailyReportData } from '../lib/dailyReport'
import { DAY, ymd } from '../lib/calc'
import type { Expense, Product, Sale } from '../lib/types'

describe('buildDailyReportData', () => {
  it('computes today income, expenses, new products, net profit, and comparison vs yesterday', () => {
    const now = new Date('2026-11-27T14:00:00Z').getTime()
    const yesterday = now - DAY
    const todayStr = ymd(now)
    const yestStr = ymd(yesterday)

    const sales: Sale[] = [
      {
        number: 1,
        items: [{ productId: 'p1', name: 'أرز', qty: 2, price: 500, cost: 350 }],
        subtotal: 1000,
        discount: 0,
        total: 1000,
        paid: 800,
        remaining: 200,
        method: 'partial',
        createdAt: now - 1000,
        by: 'عامل 1',
      },
      {
        number: 2,
        items: [{ productId: 'p1', name: 'أرز', qty: 1, price: 500, cost: 350 }],
        subtotal: 500,
        discount: 0,
        total: 500,
        paid: 500,
        remaining: 0,
        method: 'cash',
        createdAt: yesterday,
        by: 'عامل 1',
      },
    ]

    const expenses: Expense[] = [
      { category: 'النقل', amount: 100, description: 'شحن', date: todayStr, createdAt: now - 2000 },
      { category: 'الكهرباء', amount: 50, date: yestStr, createdAt: yesterday },
    ]

    const products: Product[] = [
      { name: 'زيت', unit: 'لتر', buy: 120, sell: 150, qty: 10, min: 2, createdAt: now - 500 },
      { name: 'أرز', unit: 'كيس', buy: 350, sell: 500, qty: 5, min: 1, createdAt: yesterday },
    ]

    const res = buildDailyReportData({ sales, expenses, products, now })

    expect(res.date).toBe(todayStr)
    expect(res.yesterdayDate).toBe(yestStr)
    expect(res.summary.salesCount).toBe(1)
    expect(res.summary.revenue).toBe(1000)
    expect(res.summary.cost).toBe(700)
    expect(res.summary.grossProfit).toBe(300)
    expect(res.summary.expensesTotal).toBe(100)
    expect(res.summary.netProfit).toBe(200)
    expect(res.summary.cashIn).toBe(800)
    expect(res.summary.yesterdayRevenue).toBe(500)
    expect(res.summary.yesterdayExpenses).toBe(50)
    expect(res.summary.yesterdayNetProfit).toBe(100)
    expect(res.summary.revenueDiff).toBe(500)
    expect(res.summary.profitDiff).toBe(100)
    expect(res.summary.productsAddedCount).toBe(1)
    expect(res.summary.expensesCount).toBe(1)
    expect(res.newProducts).toHaveLength(1)
    expect(res.newProducts[0].name).toBe('زيت')
    expect(res.newExpenses).toHaveLength(1)
    expect(res.newExpenses[0].category).toBe('النقل')
  })
})
