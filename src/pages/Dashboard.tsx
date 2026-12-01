import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CheckCircle2, Circle, FlaskConical, PackagePlus, Receipt, ShoppingCart, Trash2, Users } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useCol } from '../lib/db'
import { clearDemo, loadDemo } from '../lib/demo'
import { DAY, calcProfit, netSales, r2, saleCost, startOfDay, startOfMonth, ymd } from '../lib/calc'
import { formatMoney } from '../lib/format'
import type { Expense, Party, Product, Sale } from '../lib/types'
import { Confirm, Spinner, Stat, Tabs, useToast } from '../components/ui'

type Range = 'week' | 'month' | '6months' | 'year' | 'custom'
const COLORS = ['#0b2447', '#16a34a', '#1d4380', '#f59e0b', '#e11d48', '#64748b', '#0891b2', '#7c3aed']

export default function Dashboard() {
  const { store, member, user, role, plan, can } = useAuth()
  const toast = useToast()
  const [range, setRange] = useState<Range>('month')
  const [anchorToday] = useState(() => startOfDay(Date.now()))
  const [from, setFrom] = useState(() => ymd(Date.now() - 30 * DAY))
  const [to, setTo] = useState(() => ymd(Date.now()))
  const [busyDemo, setBusyDemo] = useState(false)
  const [confirmDemo, setConfirmDemo] = useState<'load' | 'clear' | null>(null)

  const [start, end, querySinceMs] = useMemo(() => {
    const endDay = anchorToday + DAY - 1
    const monthStart = startOfMonth(anchorToday)
    const weekStart = startOfDay(anchorToday - 6 * DAY)
    const baseMin = Math.min(monthStart, weekStart)

    if (range === 'week') return [weekStart, endDay, baseMin]
    if (range === 'month') return [monthStart, endDay, baseMin]
    if (range === '6months') {
      const d = new Date(anchorToday)
      const s6 = new Date(d.getFullYear(), d.getMonth() - 5, 1).getTime()
      return [s6, endDay, Math.min(s6, baseMin)]
    }
    if (range === 'year') {
      const sy = new Date(new Date(anchorToday).getFullYear(), 0, 1).getTime()
      return [sy, endDay, Math.min(sy, baseMin)]
    }
    const cs = Number.isFinite(new Date(from).getTime()) ? startOfDay(new Date(from).getTime()) : monthStart
    const ce = Number.isFinite(new Date(to).getTime()) ? startOfDay(new Date(to).getTime()) + DAY - 1 : endDay
    return [cs, ce, Math.min(cs, baseMin)]
  }, [range, from, to, anchorToday])

  const querySinceDate = useMemo(() => ymd(querySinceMs), [querySinceMs])

  const { data: sales, loading } = useCol<Sale>('sales', { sinceMs: querySinceMs })
  const { data: expenses } = useCol<Expense>('expenses', { sinceDate: querySinceDate, dateField: 'date' })
  const { data: products } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const { data: suppliers } = useCol<Party>('suppliers')

  const inRange = useMemo(() => sales.filter((s) => s.createdAt >= start && s.createdAt <= end), [sales, start, end])
  const expRange = useMemo(() => expenses.filter((e) => { const t = new Date(e.date).getTime(); return t >= startOfDay(start) && t <= end }), [expenses, start, end])

  const series = useMemo(() => {
    const days = Math.min(400, Math.max(1, Math.round((end - startOfDay(start)) / DAY) + 1))
    const byMonth = days > 62
    const map = new Map<string, { label: string; sales: number; profit: number; expenses: number }>()
    for (let i = 0; i < days; i++) {
      const d = startOfDay(start) + i * DAY
      const key = byMonth ? ymd(d).slice(0, 7) : ymd(d)
      if (!map.has(key)) map.set(key, { label: byMonth ? key : key.slice(5), sales: 0, profit: 0, expenses: 0 })
    }
    inRange.forEach((s) => { const k = byMonth ? ymd(s.createdAt).slice(0, 7) : ymd(s.createdAt); const r = map.get(k); if (r) { r.sales += netSales(s); r.profit += netSales(s) - saleCost(s) } })
    expRange.forEach((e) => { const k = byMonth ? e.date.slice(0, 7) : e.date; const r = map.get(k); if (r) { r.expenses += e.amount; r.profit -= e.amount } })
    return [...map.values()].map((r) => ({ ...r, sales: r2(r.sales), profit: r2(r.profit), expenses: r2(r.expenses) }))
  }, [inRange, expRange, start, end])

  const top = useMemo(() => {
    const m = new Map<string, number>()
    inRange.forEach((s) => s.items.forEach((i) => m.set(i.name, (m.get(i.name) ?? 0) + i.qty - (i.returned ?? 0))))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, qty]) => ({ name, qty }))
  }, [inRange])

  const expByCat = useMemo(() => {
    const m = new Map<string, number>()
    expRange.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount))
    return [...m.entries()].map(([name, value]) => ({ name, value }))
  }, [expRange])

  const monthly = useMemo(() => {
    const out: { label: string; sales: number; profit: number }[] = []
    const d = new Date(anchorToday)
    for (let i = 5; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1)
      const key = ymd(m).slice(0, 7)
      const ss = sales.filter((s) => ymd(s.createdAt).slice(0, 7) === key)
      const ee = expenses.filter((e) => e.date.startsWith(key))
      out.push({ label: key, sales: r2(ss.reduce((a, s) => a + netSales(s), 0)), profit: calcProfit(ss, ee).net })
    }
    return out
  }, [sales, expenses, anchorToday])

  if (!store) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user?.uid ?? 'owner'
  const manage = role === 'owner' || role === 'manager'
  const demoActive = products.some((p) => p.demo) || sales.some((s) => s.demo) || expenses.some((e) => e.demo)
  const needsStart = products.length === 0 || sales.length === 0
  const today = sales.filter((s) => s.createdAt >= anchorToday)
  const monthSales = sales.filter((s) => s.createdAt >= startOfMonth(anchorToday))
  const p = calcProfit(inRange, expRange)
  const stockValue = r2(products.reduce((a, x) => a + Math.max(0, x.qty) * x.buy, 0))
  const sum = (l: Sale[]) => r2(l.reduce((a, s) => a + netSales(s), 0))
  const tip = (v: unknown) => formatMoney(Number(v), cur)

  async function runDemo(action: 'load' | 'clear') {
    if (!store) return
    setConfirmDemo(null)
    setBusyDemo(true)
    try {
      if (action === 'load') {
        await loadDemo(store.id, who, { includeSuppliers: plan.features.suppliers })
        toast('تم تحميل بيانات تجريبية للاستكشاف')
      } else {
        await clearDemo(store.id)
        toast('تم حذف البيانات التجريبية')
      }
    } catch (e) {
      toast((e as Error).message, false)
    } finally {
      setBusyDemo(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">مرحباً {member?.name}</h2>
          <p className="text-sm text-slate-500">ملخص أداء متجرك وحساباته اليومية.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={range} onChange={setRange} items={[['week', 'الأسبوع'], ['month', 'الشهر'], ['6months', '6 أشهر'], ['year', 'السنة'], ['custom', 'فترة محددة']]} />
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <input type="date" dir="ltr" className="input !w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
              <span>—</span>
              <input type="date" dir="ltr" className="input !w-40" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
        </div>
      </div>

      {/* Quick Daily Actions */}
      <div className="flex flex-wrap gap-2">
        {can('sales') && <Link to="/sales" className="btn-brand whitespace-nowrap"><ShoppingCart size={17} /> بيع جديد</Link>}
        {can('products') && <Link to="/products" className="btn-ghost whitespace-nowrap"><PackagePlus size={17} /> إضافة منتج</Link>}
        {can('customers') && <Link to="/customers" className="btn-ghost whitespace-nowrap"><Users size={17} /> الزبائن والديون</Link>}
        {can('expenses') && <Link to="/expenses" className="btn-ghost whitespace-nowrap"><Receipt size={17} /> تسجيل مصروف</Link>}
      </div>

      {/* Onboarding Quick Start for new/empty stores */}
      {needsStart && (
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h3 className="text-base font-extrabold text-navy-900">ابدأ استخدام متجرك في 3 خطوات</h3>
              <p className="mt-1 text-sm text-slate-600">
                المتجر جديد حالياً، لذا تظهر الأرقام والرسوم البيانية صفرية. أضف منتجاتك وسجّل أول عملية بيع، أو حمّل بيانات تجريبية جاهزة لتجربة النظام فوراً.
              </p>
            </div>
            {manage && !demoActive && (
              <button
                type="button"
                disabled={busyDemo}
                onClick={() => setConfirmDemo('load')}
                className="btn-primary whitespace-nowrap"
              >
                <FlaskConical size={16} />
                {busyDemo ? 'جارٍ التحميل…' : 'تحميل بيانات تجريبية'}
              </button>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Link to="/products" className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-navy-500">
              {products.length > 0 ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-600" /> : <Circle size={18} className="mt-0.5 shrink-0 text-slate-400" />}
              <div>
                <div className="text-sm font-bold text-navy-900">1. أضف منتجاتك</div>
                <div className="text-xs text-slate-500">حدّد سعر الشراء والبيع والكمية المتوفرة</div>
              </div>
            </Link>
            <Link to="/sales" className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-navy-500">
              {sales.length > 0 ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-600" /> : <Circle size={18} className="mt-0.5 shrink-0 text-slate-400" />}
              <div>
                <div className="text-sm font-bold text-navy-900">2. سجّل أول بيع</div>
                <div className="text-xs text-slate-500">نقداً أو بالدين — تُخصم الكمية تلقائياً</div>
              </div>
            </Link>
            <Link to="/cash" className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-navy-500">
              <Circle size={18} className="mt-0.5 shrink-0 text-slate-400" />
              <div>
                <div className="text-sm font-bold text-navy-900">3. راجع الصندوق والأرباح</div>
                <div className="text-xs text-slate-500">تابع النقدية المتوفرة وصافي الربح هنا</div>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Demo Data Notice Banner */}
      {manage && demoActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>يحتوي المتجر على بيانات تجريبية للاستكشاف (مُعلَّمة بـ «تجريبي»). احذفها قبل تسجيل مبيعاتك الحقيقية.</span>
          <button
            type="button"
            disabled={busyDemo}
            onClick={() => setConfirmDemo('clear')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-rose-600 shadow-sm hover:bg-rose-50"
          >
            <Trash2 size={14} />
            {busyDemo ? 'جارٍ الحذف…' : 'حذف البيانات التجريبية'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="مبيعات اليوم" value={formatMoney(sum(today), cur)} tone="green" />
        <Stat label="مبيعات الشهر" value={formatMoney(sum(monthSales), cur)} />
        <Stat label="صافي الربح (الفترة)" value={formatMoney(p.net, cur)} tone={p.net >= 0 ? 'green' : 'red'} sub={`الربح الإجمالي ${formatMoney(p.gross, cur)}`} />
        <Stat label="المصاريف (الفترة)" value={formatMoney(p.exp, cur)} tone="amber" />
        <Stat label="قيمة المخزون الحالي" value={formatMoney(stockValue, cur)} />
        <Stat label="ديون الزبائن" value={formatMoney(customers.reduce((a, c) => a + c.debt, 0), cur)} tone="red" />
        <Stat label="مستحقات الموردين" value={formatMoney(suppliers.reduce((a, c) => a + c.debt, 0), cur)} tone="red" />
        <div className="grid grid-cols-3 gap-2">
          <Stat label="المنتجات" value={String(products.length)} />
          <Stat label="الزبائن" value={String(customers.length)} />
          <Stat label="فواتير الفترة" value={String(inRange.length)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Chart title="تطور المبيعات" empty={!inRange.length}>
          <LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Line type="monotone" dataKey="sales" name="المبيعات" stroke="#0b2447" strokeWidth={2.5} dot={false} /></LineChart>
        </Chart>
        <Chart title="تطور الأرباح" empty={!inRange.length && !expRange.length}>
          <LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Line type="monotone" dataKey="profit" name="صافي الربح" stroke="#16a34a" strokeWidth={2.5} dot={false} /></LineChart>
        </Chart>
        <Chart title="المصاريف حسب التصنيف" empty={!expByCat.length}>
          <PieChart><Pie data={expByCat} dataKey="value" nameKey="name" outerRadius={85} label>{expByCat.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip formatter={tip} /><Legend /></PieChart>
        </Chart>
        <Chart title="المنتجات الأكثر مبيعاً (الكمية)" empty={!top.length}>
          <BarChart data={top} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis type="number" fontSize={11} /><YAxis type="category" dataKey="name" fontSize={11} width={90} orientation="right" /><Tooltip /><Bar dataKey="qty" name="الكمية" fill="#16a34a" radius={4} /></BarChart>
        </Chart>
        <div className="lg:col-span-2">
          <Chart
            title="مقارنة آخر 6 أشهر: المبيعات والأرباح"
            empty={monthly.every((m) => !m.sales && !m.profit)}
            action={(range === 'week' || range === 'month') ? (
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setRange('6months')}>
                تحميل بيانات 6 أشهر
              </button>
            ) : undefined}
          >
            <BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Legend /><Bar dataKey="sales" name="المبيعات" fill="#0b2447" radius={4} /><Bar dataKey="profit" name="صافي الربح" fill="#16a34a" radius={4} /></BarChart>
          </Chart>
        </div>
      </div>

      {confirmDemo === 'load' && (
        <Confirm
          danger={false}
          text="تحميل منتجات ومبيعات ومصاريف تجريبية لاستكشاف الرسوم والتقارير؟ يمكنك حذفها لاحقاً بضغطة واحدة."
          onNo={() => setConfirmDemo(null)}
          onYes={() => runDemo('load')}
        />
      )}
      {confirmDemo === 'clear' && (
        <Confirm
          text="حذف كل البيانات التجريبية فقط دون المساس ببياناتك الحقيقية؟"
          onNo={() => setConfirmDemo(null)}
          onYes={() => runDemo('clear')}
        />
      )}
    </div>
  )
}

function Chart({ title, empty, action, children }: { title: string; empty: boolean; action?: React.ReactNode; children: React.ReactElement }) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-navy-900">{title}</h3>
        {action}
      </div>
      {empty ? <div className="grid h-56 place-items-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-sm text-slate-500">لا توجد بيانات في هذه الفترة — يظهر الرسم البياني تلقائياً بعد تسجيل أول مبيعات أو مصاريف.</div>
        : <div dir="ltr" className="h-56"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>}
    </div>
  )
}
