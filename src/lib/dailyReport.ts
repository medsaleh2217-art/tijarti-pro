import { doc, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { scol } from './db'
import { DAY, calcProfit, r2, ymd } from './calc'
import { formatMoney } from './format'
import type {
  DailyReport,
  DailyReportExpenseItem,
  DailyReportProductItem,
  DailyReportSummary,
  Expense,
  Product,
  Role,
  Sale,
  StoreNotification,
} from './types'

const clip = (s: string, max: number) => s.trim().slice(0, max)

export interface DailyReportCalcInput {
  sales: Sale[]
  expenses: Expense[]
  products: Product[]
  now?: number
}

export function buildDailyReportData({ sales, expenses, products, now = Date.now() }: DailyReportCalcInput): {
  date: string
  yesterdayDate: string
  summary: DailyReportSummary
  newProducts: DailyReportProductItem[]
  newExpenses: DailyReportExpenseItem[]
} {
  const date = ymd(now)
  const yesterdayDate = ymd(now - DAY)

  const todaySales = sales.filter((s) => ymd(s.createdAt) === date)
  const yesterdaySales = sales.filter((s) => ymd(s.createdAt) === yesterdayDate)

  const todayExpensesList = expenses.filter((e) => e.date === date || ymd(e.createdAt) === date)
  const yesterdayExpensesList = expenses.filter((e) => e.date === yesterdayDate || (e.date !== date && ymd(e.createdAt) === yesterdayDate))

  const todayProductsList = products.filter((p) => ymd(p.createdAt) === date)

  const todayP = calcProfit(todaySales, todayExpensesList)
  const yestP = calcProfit(yesterdaySales, yesterdayExpensesList)
  const cashIn = r2(todaySales.reduce((a, s) => a + (Number.isFinite(s.paid) ? s.paid : 0), 0))

  const summary: DailyReportSummary = {
    salesCount: todaySales.length,
    revenue: todayP.revenue,
    cost: todayP.cost,
    grossProfit: todayP.gross,
    expensesTotal: todayP.exp,
    netProfit: todayP.net,
    cashIn,
    productsAddedCount: todayProductsList.length,
    expensesCount: todayExpensesList.length,
    yesterdayRevenue: yestP.revenue,
    yesterdayExpenses: yestP.exp,
    yesterdayNetProfit: yestP.net,
    revenueDiff: r2(todayP.revenue - yestP.revenue),
    profitDiff: r2(todayP.net - yestP.net),
  }

  const newProducts: DailyReportProductItem[] = todayProductsList.slice(0, 50).map((p) => ({
    name: clip(p.name, 160),
    unit: clip(p.unit || 'قطعة', 30),
    qty: Math.max(0, Number.isFinite(p.qty) ? p.qty : 0),
    buy: Math.max(0, Number.isFinite(p.buy) ? p.buy : 0),
    sell: Math.max(0, Number.isFinite(p.sell) ? p.sell : 0),
  }))

  const newExpenses: DailyReportExpenseItem[] = todayExpensesList.slice(0, 50).map((e) => ({
    category: clip(e.category || 'أخرى', 80),
    amount: Math.max(0, Number.isFinite(e.amount) ? e.amount : 0),
    ...(e.description ? { description: clip(e.description, 300) } : {}),
  }))

  return { date, yesterdayDate, summary, newProducts, newExpenses }
}

export async function submitDailyReport(params: {
  storeId: string
  currency: string
  uid: string
  name: string
  role: Role
  sales: Sale[]
  expenses: Expense[]
  products: Product[]
  note?: string
}) {
  const now = Date.now()
  const built = buildDailyReportData({
    sales: params.sales,
    expenses: params.expenses,
    products: params.products,
    now,
  })
  const actor = clip(params.name || 'موظف', 120) || 'موظف'
  const note = params.note ? clip(params.note, 500) : ''

  const reportRef = doc(scol(params.storeId, 'dailyReports'))
  const notifRef = doc(scol(params.storeId, 'notifications'))

  const report: DailyReport = {
    date: built.date,
    submittedByUid: params.uid,
    submittedByName: actor,
    submittedByRole: params.role,
    ...(note ? { note } : {}),
    summary: built.summary,
    newProducts: built.newProducts,
    newExpenses: built.newExpenses,
    createdAt: now,
  }

  const notif: StoreNotification = {
    greeting: 'مرحبًا',
    message: 'التقرير جاهز',
    detail: clip(
      `أرسل ${actor} تقرير يوم ${built.date} · الدخل: ${formatMoney(built.summary.revenue, params.currency)} · صافي الربح: ${formatMoney(built.summary.netProfit, params.currency)}`,
      400,
    ),
    reportId: reportRef.id,
    date: built.date,
    byName: actor,
    byUid: params.uid,
    read: false,
    createdAt: now,
  }

  const b = writeBatch(db)
  b.set(reportRef, report)
  b.set(notifRef, notif)
  await b.commit()
  return { reportId: reportRef.id, notifId: notifRef.id, report, notif }
}
