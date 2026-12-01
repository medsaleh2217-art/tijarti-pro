import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardCheck, Send } from 'lucide-react'
import { authError, useAuth } from '../lib/auth'
import { DAY, startOfDay, ymd } from '../lib/calc'
import { audit, useCol } from '../lib/db'
import { buildDailyReportData, submitDailyReport } from '../lib/dailyReport'
import { formatMoney } from '../lib/format'
import type { Expense, Product, Sale } from '../lib/types'
import { useToast } from './ui'

export default function DailySubmitBar() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const { todayStart, twoDaysStartMs, twoDaysStartDate } = useMemo(() => {
    const today = startOfDay(Date.now())
    return {
      todayStart: today,
      twoDaysStartMs: startOfDay(today - DAY),
      twoDaysStartDate: ymd(today - DAY),
    }
  }, [])
  const { data: sales } = useCol<Sale>('sales', { sinceMs: twoDaysStartMs })
  const { data: expenses } = useCol<Expense>('expenses', { sinceDate: twoDaysStartDate, dateField: 'date' })
  const { data: products } = useCol<Product>('products', { sinceMs: todayStart })
  const [busy, setBusy] = useState(false)
  const [sentAt, setSentAt] = useState<number | null>(null)

  if (!store || !user || !role) return null

  const { summary } = buildDailyReportData({ sales, expenses, products })
  const cur = store.currency
  const actor = member?.name ?? user.displayName ?? user.email ?? user.uid

  async function handleSend() {
    if (!store || !user || !role) return
    setBusy(true)
    try {
      await submitDailyReport({
        storeId: store.id,
        currency: cur,
        uid: user.uid,
        name: actor,
        role,
        sales,
        expenses,
        products,
      })
      audit(store.id, actor, 'إرسال', 'التقرير اليومي', `الدخل ${summary.revenue} • المصاريف ${summary.expensesTotal} • منتجات ${summary.productsAddedCount}`)
      setSentAt(Date.now())
      toast('تم إرسال التقرير اليومي وإشعار المدير بنجاح')
    } catch (e) {
      toast(authError(e), false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
            <ClipboardCheck size={17} className="text-brand-600" />
            <span>ملخص عمل اليوم الجاهز للإرسال</span>
            {sentAt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                <CheckCircle2 size={13} /> تم الإرسال للمدير
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            الدخل: <b>{formatMoney(summary.revenue, cur)}</b> ({summary.salesCount} فاتورة) · المصاريف:{' '}
            <b>{formatMoney(summary.expensesTotal, cur)}</b> ({summary.expensesCount}) · منتجات جديدة اليوم:{' '}
            <b>{summary.productsAddedCount}</b>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/daily-report" className="btn-ghost !py-2 text-xs">
            معاينة التقرير اليومي
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={handleSend}
            className="btn-brand whitespace-nowrap"
          >
            <Send size={16} />
            {busy ? 'جارٍ الإرسال…' : 'إرسال التقرير اليومي للمدير'}
          </button>
        </div>
      </div>
    </div>
  )
}
