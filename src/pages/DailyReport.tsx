import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, PackagePlus, Receipt, Send, ShoppingCart } from 'lucide-react'
import { authError, useAuth } from '../lib/auth'
import { DAY, startOfDay, ymd } from '../lib/calc'
import { audit, useCol } from '../lib/db'
import { buildDailyReportData, submitDailyReport } from '../lib/dailyReport'
import { formatDateTime, formatMoney, formatNum } from '../lib/format'
import { ROLE_LABELS } from '../lib/perms'
import type { DailyReport as DailyReportDoc, Expense, Product, Sale } from '../lib/types'
import { Badge, Empty, Field, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

export default function DailyReport() {
  const { store, user, member, role, can } = useAuth()
  const toast = useToast()
  const { todayStart, twoDaysStartMs, twoDaysStartDate } = useMemo(() => {
    const today = startOfDay(Date.now())
    return {
      todayStart: today,
      twoDaysStartMs: startOfDay(today - DAY),
      twoDaysStartDate: ymd(today - DAY),
    }
  }, [])
  const { data: sales, loading } = useCol<Sale>('sales', { sinceMs: twoDaysStartMs })
  const { data: expenses } = useCol<Expense>('expenses', { sinceDate: twoDaysStartDate, dateField: 'date' })
  const { data: products } = useCol<Product>('products', { sinceMs: todayStart })
  const { data: reports } = useCol<DailyReportDoc>('dailyReports', { orderField: 'createdAt', limitCount: 30 })
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentId, setSentId] = useState<string | null>(null)

  if (!store || !user || !role) return null
  if (loading) return <Spinner />

  const cur = store.currency
  const actor = member?.name ?? user.displayName ?? user.email ?? user.uid
  const { date, summary, newProducts, newExpenses } = buildDailyReportData({ sales, expenses, products })
  const todayReports = reports.filter((r) => r.date === date)

  async function send() {
    if (!store || !user || !role) return
    setBusy(true)
    try {
      const res = await submitDailyReport({
        storeId: store.id,
        currency: cur,
        uid: user.uid,
        name: actor,
        role,
        sales,
        expenses,
        products,
        note,
      })
      audit(store.id, actor, 'إرسال', 'التقرير اليومي', `تقرير ${date} • صافي الربح ${summary.netProfit}`)
      setSentId(res.reportId)
      setNote('')
      toast('تم إرسال التقرير اليومي وإرسال إشعار للمدير')
    } catch (e) {
      toast(authError(e), false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="التقرير اليومي"
        sub={`تقرير يوم ${date} — جميع المبيعات والمصاريف والمنتجات المسجّلة اليوم تُرسل مباشرة إلى المدير`}
      >
        <div className="flex flex-wrap gap-2">
          {can('sales') && <Link to="/sales" className="btn-ghost"><ShoppingCart size={16} /> بيع جديد</Link>}
          {can('products') && <Link to="/products" className="btn-ghost"><PackagePlus size={16} /> إضافة منتج</Link>}
          {can('expenses') && <Link to="/expenses" className="btn-ghost"><Receipt size={16} /> تسجيل مصروف</Link>}
        </div>
      </PageHead>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="الدخل اليومي (المبيعات)" value={formatMoney(summary.revenue, cur)} tone="green" sub={`${summary.salesCount} فاتورة · نقداً ${formatMoney(summary.cashIn, cur)}`} />
        <Stat label="مصاريف اليوم" value={formatMoney(summary.expensesTotal, cur)} tone="amber" sub={`${summary.expensesCount} عملية مصروف`} />
        <Stat
          label="صافي ربح اليوم"
          value={formatMoney(summary.netProfit, cur)}
          tone={summary.netProfit >= 0 ? 'green' : 'red'}
          sub={`مقارنة بالأمس: ${summary.profitDiff >= 0 ? '+' : ''}${formatMoney(summary.profitDiff, cur)}`}
        />
        <Stat label="المنتجات المسجّلة اليوم" value={String(summary.productsAddedCount)} sub="منتجات أضيفت هذا اليوم" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-extrabold text-navy-900">المنتجات الجديدة اليوم ({newProducts.length})</h3>
          {newProducts.length === 0 ? (
            <div className="card"><Empty text="لم تُضف منتجات جديدة اليوم" /></div>
          ) : (
            <Table head={['المنتج', 'الكمية', 'الشراء', 'البيع']}>
              {newProducts.map((p, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 font-bold text-navy-900">{p.name}</td>
                  <td className="px-4 py-2.5">{formatNum(p.qty)} {p.unit}</td>
                  <td className="px-4 py-2.5">{formatMoney(p.buy, cur)}</td>
                  <td className="px-4 py-2.5 font-bold text-brand-600">{formatMoney(p.sell, cur)}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-extrabold text-navy-900">المصاريف المسجّلة اليوم ({newExpenses.length})</h3>
          {newExpenses.length === 0 ? (
            <div className="card"><Empty text="لم تُسجَّل مصاريف اليوم" /></div>
          ) : (
            <Table head={['التصنيف', 'الوصف', 'القيمة']}>
              {newExpenses.map((e, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5"><Badge tone="blue">{e.category}</Badge></td>
                  <td className="px-4 py-2.5 text-slate-600">{e.description || '—'}</td>
                  <td className="px-4 py-2.5 font-bold text-rose-600">{formatMoney(e.amount, cur)}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      </div>

      {todayReports.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-extrabold text-navy-900">التقارير المرسلة اليوم ({todayReports.length})</h3>
          <div className="card divide-y divide-slate-100">
            {todayReports.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <div className="font-bold text-navy-900">
                    {r.submittedByName} <Badge tone="blue">{ROLE_LABELS[r.submittedByRole]}</Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(r.createdAt)}{r.note ? ` · ${r.note}` : ''}
                  </div>
                </div>
                <div className="text-end text-xs">
                  <div className="font-bold text-navy-900">الدخل: {formatMoney(r.summary.revenue, cur)}</div>
                  <div className="text-brand-600">صافي الربح: {formatMoney(r.summary.netProfit, cur)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Send action at bottom of page */}
      <div className="card space-y-4 border-brand-500/30 bg-white p-5">
        <Field label="ملاحظة للمدير (اختياري)">
          <textarea
            className="input"
            rows={2}
            placeholder="أضف أي ملاحظة عن حركة اليوم أو المصاريف أو البضاعة…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {sentId ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-brand-600">
                <CheckCircle2 size={16} /> تم إرسال التقرير اليومي وإشعار المدير («مرحبًا — التقرير جاهز»)
              </span>
            ) : (
              'عند الضغط على إرسال، تصل جميع بيانات اليوم إلى المدير مع إشعار «التقرير جاهز».'
            )}
          </div>
          <button type="button" disabled={busy} onClick={send} className="btn-brand w-full sm:w-auto !px-6 !py-3 text-base">
            <Send size={18} />
            {busy ? 'جارٍ إرسال التقرير…' : 'إرسال التقرير اليومي للمدير'}
          </button>
        </div>
      </div>
    </div>
  )
}
