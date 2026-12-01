import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClipboardCheck, Download, FileSpreadsheet, TrendingDown, TrendingUp } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { fetchColOnce, useCol } from '../lib/db'
import { DAY, calcProfit, startOfDay, startOfMonth, ymd } from '../lib/calc'
import { buildDailyReportData } from '../lib/dailyReport'
import { downloadPdf, exportXlsx } from '../lib/export'
import {
  FULL_REPORT_KINDS,
  REPORT_LABELS,
  buildReportTable,
  parseLocalDayEnd,
  parseLocalDayStart,
  type ExportPeriod,
  type ReportKind,
} from '../lib/reportExport'
import { formatDate, formatDateTime, formatMoney, formatNum } from '../lib/format'
import { ROLE_LABELS } from '../lib/perms'
import type { CashMove, DailyReport, Expense, Party, Product, Sale } from '../lib/types'
import ExportPeriodModal from '../components/ExportPeriodModal'
import { Badge, Empty, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

type Rep = ReportKind
const FULL = FULL_REPORT_KINDS
const LABEL = REPORT_LABELS

export default function Reports() {
  const { store, plan } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedReportId = searchParams.get('reportId')
  const [from, setFrom] = useState(() => ymd(startOfMonth(Date.now())))
  const [to, setTo] = useState(() => ymd(Date.now()))
  const [twoDaysStartMs] = useState(() => startOfDay(Date.now() - DAY))
  const [todayEndMs] = useState(() => startOfDay(Date.now()) + DAY - 1)
  const twoDaysStartDate = useMemo(() => ymd(twoDaysStartMs), [twoDaysStartMs])
  const todayDate = useMemo(() => ymd(todayEndMs), [todayEndMs])

  const s0 = parseLocalDayStart(from), s1 = parseLocalDayEnd(to)
  const querySinceMs = Math.min(s0, twoDaysStartMs)
  const queryUntilMs = Math.max(s1, todayEndMs)
  const querySinceDate = from < twoDaysStartDate ? from : twoDaysStartDate
  const queryUntilDate = to > todayDate ? to : todayDate

  const { data: sales, loading } = useCol<Sale>('sales', { sinceMs: querySinceMs, untilMs: queryUntilMs })
  const { data: expenses } = useCol<Expense>('expenses', { sinceDate: querySinceDate, untilDate: queryUntilDate, dateField: 'date' })
  const { data: products } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const { data: suppliers } = useCol<Party>('suppliers')
  const { data: cash } = useCol<CashMove>('cashMoves', { sinceMs: querySinceMs, untilMs: queryUntilMs })
  const { data: dailyReports } = useCol<DailyReport>('dailyReports', { orderField: 'createdAt', limitCount: 30 })
  const [rep, setRep] = useState<Rep>('daily')
  const [viewMode, setViewMode] = useState<'submitted' | 'live'>('submitted')
  const [exportTarget, setExportTarget] = useState<'xlsx' | 'pdf' | null>(null)
  const [exporting, setExporting] = useState(false)
  const [pdfSnapshot, setPdfSnapshot] = useState<{
    filename: string
    storeName: string
    reportLabel: string
    periodLabel: string
    head: string[]
    rows: string[][]
  } | null>(null)

  const sortedDaily = useMemo(
    () => [...dailyReports].sort((a, b) => b.createdAt - a.createdAt),
    [dailyReports],
  )
  const selectedSubmitted = useMemo(() => {
    if (requestedReportId) {
      return sortedDaily.find((r) => r.id === requestedReportId) ?? sortedDaily[0] ?? null
    }
    return sortedDaily[0] ?? null
  }, [requestedReportId, sortedDaily])

  const liveDaily = useMemo(
    () => buildDailyReportData({ sales, expenses, products }),
    [sales, expenses, products],
  )

  const S = useMemo(() => sales.filter((s) => s.createdAt >= s0 && s.createdAt <= s1), [sales, s0, s1])
  const E = useMemo(() => expenses.filter((e) => { const t = parseLocalDayStart(e.date); return t >= s0 && t <= s1 }), [expenses, s0, s1])

  const table = useMemo(
    () => buildReportTable({
      rep,
      sales,
      expenses,
      products,
      customers,
      suppliers,
      cash,
      period: { scope: 'range', from, to },
      currency: store?.currency ?? 'MRU',
    }),
    [rep, sales, expenses, products, customers, suppliers, cash, from, to, store?.currency],
  )

  useEffect(() => {
    if (!pdfSnapshot) return
    let cancelled = false
    const frame1 = requestAnimationFrame(() => {
      requestAnimationFrame(async () => {
        try {
          await downloadPdf('report-export-print', pdfSnapshot.filename)
          if (!cancelled) toast('تم تنزيل ملف PDF بنجاح')
        } catch (err) {
          if (!cancelled) toast((err as Error).message || 'تعذّر إنشاء ملف PDF', false)
        } finally {
          if (!cancelled) {
            setPdfSnapshot(null)
            setExporting(false)
            setExportTarget(null)
          }
        }
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame1)
    }
  }, [pdfSnapshot, toast])

  async function handleExportConfirm(period: ExportPeriod) {
    if (!store || !exportTarget) return
    setExporting(true)
    try {
      const hasRangeDates = period.scope === 'range' && Boolean(period.from && period.to)
      const needsHistoricalFetch =
        period.scope === 'all' ||
        (hasRangeDates &&
          (parseLocalDayStart(period.from!) < querySinceMs || parseLocalDayEnd(period.to!) > queryUntilMs))
      let expSales = sales
      let expExpenses = expenses
      let expCash = cash
      if (needsHistoricalFetch) {
        const msOpts =
          period.scope === 'range' && period.from && period.to
            ? { sinceMs: parseLocalDayStart(period.from), untilMs: parseLocalDayEnd(period.to) }
            : {}
        const dateOpts =
          period.scope === 'range' && period.from && period.to
            ? { sinceDate: period.from, untilDate: period.to, dateField: 'date' }
            : {}
        ;[expSales, expExpenses, expCash] = await Promise.all([
          fetchColOnce<Sale>(store.id, 'sales', msOpts),
          fetchColOnce<Expense>(store.id, 'expenses', dateOpts),
          fetchColOnce<CashMove>(store.id, 'cashMoves', msOpts),
        ])
      }
      const built = buildReportTable({
        rep,
        sales: expSales,
        expenses: expExpenses,
        products,
        customers,
        suppliers,
        cash: expCash,
        period,
        currency: store.currency,
      })
      const filename = `${LABEL[rep]}-${built.bounds.fileTag}`
      if (exportTarget === 'xlsx') {
        await exportXlsx(filename, [built.head, ...built.rows])
        toast('تم تصدير ملف Excel بنجاح')
        setExporting(false)
        setExportTarget(null)
      } else {
        setPdfSnapshot({
          filename,
          storeName: store.name,
          reportLabel: LABEL[rep],
          periodLabel: built.bounds.label,
          head: built.head,
          rows: built.rows,
        })
      }
    } catch (err) {
      toast((err as Error).message || 'تعذّر التصدير', false)
      setExporting(false)
    }
  }

  if (!store) return null
  if (loading) return <Spinner />
  const p = calcProfit(S, E)
  const cur = store.currency
  const locked = !plan.features.fullReports && FULL.includes(rep)
  const needsRange = !['stock', 'stale', 'cdebt', 'sdebt'].includes(rep)

  const useSubmitted = Boolean(selectedSubmitted && (requestedReportId || viewMode === 'submitted'))
  const dailyView = useSubmitted && selectedSubmitted
    ? {
        date: selectedSubmitted.date,
        summary: selectedSubmitted.summary,
        newProducts: selectedSubmitted.newProducts,
        newExpenses: selectedSubmitted.newExpenses,
        meta: `مرسل من ${selectedSubmitted.submittedByName} (${ROLE_LABELS[selectedSubmitted.submittedByRole]}) · ${formatDateTime(selectedSubmitted.createdAt)}`,
        note: selectedSubmitted.note,
      }
    : {
        date: liveDaily.date,
        summary: liveDaily.summary,
        newProducts: liveDaily.newProducts,
        newExpenses: liveDaily.newExpenses,
        meta: `عرض مباشر لبيانات اليوم (${liveDaily.date})`,
        note: '',
      }
  const ds = dailyView.summary
  const profitUp = ds.profitDiff >= 0
  const revUp = ds.revenueDiff >= 0

  return (
    <div className="space-y-6">
      <PageHead title="التقارير والأرباح" sub="الربح يُحسب من تكلفة البضاعة المباعة فعلياً، والمبيعات الآجلة ليست نقداً مستلماً">
        <button className="btn-ghost" disabled={locked || exporting} onClick={() => setExportTarget('xlsx')}><FileSpreadsheet size={17} /> Excel</button>
        <button className="btn-brand" disabled={locked || exporting} onClick={() => setExportTarget('pdf')}><Download size={17} /> PDF</button>
      </PageHead>

      {/* Daily Worker Report & Yesterday Comparison */}
      <section className="card space-y-4 border-brand-500/30 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-navy-900">التقرير اليومي ومقارنة الأرباح بالأمس</h2>
              <p className="text-xs text-slate-600">{dailyView.meta}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sortedDaily.length > 0 && (
              <select
                aria-label="اختيار التقرير المرسل"
                className="input !w-auto !py-1.5 text-xs"
                value={useSubmitted && selectedSubmitted ? selectedSubmitted.id : '__live__'}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '__live__') {
                    setViewMode('live')
                    setSearchParams({})
                  } else {
                    setViewMode('submitted')
                    setSearchParams({ reportId: val })
                  }
                }}
              >
                {sortedDaily.map((r) => (
                  <option key={r.id} value={r.id}>
                    تقرير {r.date} — {r.submittedByName} ({formatDateTime(r.createdAt)})
                  </option>
                ))}
                <option value="__live__">الملخص المباشر الآن ({liveDaily.date})</option>
              </select>
            )}
          </div>
        </div>

        {dailyView.note && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <b className="text-navy-900">ملاحظة الموظف:</b> {dailyView.note}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500">الدخل اليومي (المبيعات)</div>
            <div className="mt-1 text-xl font-extrabold text-navy-900">{formatMoney(ds.revenue, cur)}</div>
            <div className="mt-1 flex items-center gap-1 text-xs">
              {revUp ? <TrendingUp size={14} className="text-brand-600" /> : <TrendingDown size={14} className="text-rose-600" />}
              <span className={revUp ? 'font-bold text-brand-600' : 'font-bold text-rose-600'}>
                {ds.revenueDiff >= 0 ? '+' : ''}{formatMoney(ds.revenueDiff, cur)}
              </span>
              <span className="text-slate-500">عن الأمس</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{ds.salesCount} فاتورة · محصّل نقداً {formatMoney(ds.cashIn, cur)}</div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500">صافي ربح اليوم</div>
            <div className={`mt-1 text-xl font-extrabold ${ds.netProfit >= 0 ? 'text-brand-600' : 'text-rose-600'}`}>
              {formatMoney(ds.netProfit, cur)}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs">
              {profitUp ? <TrendingUp size={14} className="text-brand-600" /> : <TrendingDown size={14} className="text-rose-600" />}
              <span className={profitUp ? 'font-bold text-brand-600' : 'font-bold text-rose-600'}>
                {ds.profitDiff >= 0 ? '+' : ''}{formatMoney(ds.profitDiff, cur)}
              </span>
              <span className="text-slate-500">مقارنة بالأمس</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">الربح الإجمالي: {formatMoney(ds.grossProfit, cur)}</div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500">صافي ربح الأمس</div>
            <div className="mt-1 text-xl font-extrabold text-navy-900">{formatMoney(ds.yesterdayNetProfit, cur)}</div>
            <div className="mt-1 text-xs text-slate-600">دخل الأمس: <b>{formatMoney(ds.yesterdayRevenue, cur)}</b></div>
            <div className="mt-1 text-[11px] text-slate-500">مصاريف الأمس: {formatMoney(ds.yesterdayExpenses, cur)}</div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500">المصاريف والمنتجات الجديدة اليوم</div>
            <div className="mt-1 text-xl font-extrabold text-amber-600">{formatMoney(ds.expensesTotal, cur)}</div>
            <div className="mt-1 text-xs text-slate-600">{ds.expensesCount} عملية مصروف</div>
            <div className="mt-1 text-[11px] text-slate-500">منتجات مسجّلة اليوم: <b>{ds.productsAddedCount}</b></div>
          </div>
        </div>

        {(dailyView.newProducts.length > 0 || dailyView.newExpenses.length > 0) && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-extrabold text-navy-900">المنتجات الجديدة المسجّلة ({dailyView.newProducts.length})</h3>
              {dailyView.newProducts.length === 0 ? (
                <p className="rounded-xl border border-slate-100 p-3 text-xs text-slate-500">لا توجد منتجات جديدة في هذا التقرير</p>
              ) : (
                <Table head={['المنتج', 'الكمية', 'الشراء', 'البيع']}>
                  {dailyView.newProducts.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-bold text-navy-900">{item.name}</td>
                      <td className="px-3 py-2">{formatNum(item.qty)} {item.unit}</td>
                      <td className="px-3 py-2">{formatMoney(item.buy, cur)}</td>
                      <td className="px-3 py-2 font-bold text-brand-600">{formatMoney(item.sell, cur)}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-extrabold text-navy-900">المصاريف المسجّلة ({dailyView.newExpenses.length})</h3>
              {dailyView.newExpenses.length === 0 ? (
                <p className="rounded-xl border border-slate-100 p-3 text-xs text-slate-500">لا توجد مصاريف في هذا التقرير</p>
              ) : (
                <Table head={['التصنيف', 'الوصف', 'المبلغ']}>
                  {dailyView.newExpenses.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2"><Badge tone="blue">{item.category}</Badge></td>
                      <td className="px-3 py-2 text-slate-600">{item.description || '—'}</td>
                      <td className="px-3 py-2 font-bold text-rose-600">{formatMoney(item.amount, cur)}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="صافي المبيعات" value={formatMoney(p.revenue, cur)} />
        <Stat label="تكلفة البضاعة المباعة" value={formatMoney(p.cost, cur)} tone="amber" />
        <Stat label="الربح الإجمالي" value={formatMoney(p.gross, cur)} tone="green" />
        <Stat label="صافي الربح" value={formatMoney(p.net, cur)} tone={p.net >= 0 ? 'green' : 'red'} sub={`بعد مصاريف ${formatMoney(p.exp, cur)}`} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select className="input !w-auto" value={rep} onChange={(e) => setRep(e.target.value as Rep)}>
          {(Object.keys(LABEL) as Rep[]).map((k) => <option key={k} value={k}>{LABEL[k]}{!plan.features.fullReports && FULL.includes(k) ? ' 🔒' : ''}</option>)}
        </select>
        {needsRange && (
          <div className="flex items-center gap-2">
            <input type="date" dir="ltr" className="input !w-40" value={from} onChange={(e) => setFrom(e.target.value)} />—
            <input type="date" dir="ltr" className="input !w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </div>

      {locked ? (
        <div className="card p-8 text-center"><div className="mb-2 text-4xl">🔒</div><p className="font-bold text-navy-900">هذا التقرير متاح في الباقة الاحترافية وما فوق</p><p className="text-sm text-slate-500">من صفحة «الاشتراك والباقات» يمكنك طلب الترقية.</p></div>
      ) : (
        <div id="report-print" className="card overflow-x-auto bg-white p-4">
          <div className="mb-3 flex justify-between text-sm"><b className="text-navy-900">{store.name} — {LABEL[rep]}</b>{needsRange && <span className="text-slate-500">{formatDate(from)} → {formatDate(to)}</span>}</div>
          {table.rows.length === 0 ? <Empty text="لا بيانات لهذا التقرير في الفترة المحددة" /> : (
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>{table.head.map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="p-2">{c}</td>)}</tr>)}</tbody>
            </table>
          )}
        </div>
      )}

      {exportTarget && (
        <ExportPeriodModal
          target={exportTarget}
          reportLabel={LABEL[rep]}
          defaultFrom={from}
          defaultTo={to}
          busy={exporting}
          onClose={() => setExportTarget(null)}
          onConfirm={handleExportConfirm}
        />
      )}

      {pdfSnapshot && (
        <div
          id="report-export-print"
          dir="rtl"
          className="fixed top-0 left-[-9999px] w-[800px] bg-white p-6 text-slate-800"
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <div className="text-lg font-extrabold text-navy-900">{pdfSnapshot.storeName}</div>
              <div className="text-sm font-bold text-brand-600">{pdfSnapshot.reportLabel}</div>
            </div>
            <div className="text-end text-xs text-slate-500">
              <div>الفترة: <b className="text-navy-900">{pdfSnapshot.periodLabel}</b></div>
              <div>تاريخ التصدير: {formatDateTime(Date.now())}</div>
            </div>
          </div>
          {pdfSnapshot.rows.length === 0 ? (
            <div className="rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
              لا توجد بيانات لهذا التقرير في الفترة المحددة
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {pdfSnapshot.head.map((h) => (
                    <th key={h} className="p-2.5 text-start font-bold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pdfSnapshot.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    {r.map((c, j) => (
                      <td key={j} className="p-2.5">{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
