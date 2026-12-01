import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { X, CheckCircle2, AlertCircle, Search, Inbox, Lock, ArrowRight } from 'lucide-react'

// ───────── Toast ─────────
interface Toast { id: number; text: string; ok: boolean }
const ToastCtx = createContext<(text: string, ok?: boolean) => void>(() => undefined)
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const push = useCallback((text: string, ok = true) => {
    const id = Date.now() + Math.random()
    setList((l) => [...l, { id, text, ok }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 print:hidden">
        {list.map((t) => (
          <div key={t.id} className={`page-enter flex max-w-md items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${t.ok ? 'bg-brand-600' : 'bg-rose-600'}`}>
            {t.ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />} {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

// ───────── Modal ─────────
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className={`page-enter relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-extrabold text-navy-900">{title}</h3>
          <button aria-label="إغلاق" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ text, onYes, onNo, danger = true }: { text: string; onYes: () => void; onNo: () => void; danger?: boolean }) {
  return (
    <Modal title="تأكيد العملية" onClose={onNo}>
      <p className="mb-5 text-slate-700">{text}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onNo}>إلغاء</button>
        <button className={danger ? 'btn bg-rose-600 text-white hover:bg-rose-700' : 'btn-brand'} onClick={onYes}>تأكيد</button>
      </div>
    </Modal>
  )
}

// ───────── Fields ─────────
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export function NumInput({ value, onChange, min = 0, step = 'any', ...rest }: {
  value: number | ''; onChange: (v: number) => void; min?: number; step?: string; placeholder?: string; disabled?: boolean
}) {
  return (
    <input
      type="number" inputMode="decimal" dir="ltr" min={min} step={step} className="input text-start"
      value={value === 0 ? '' : value} {...rest}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
    />
  )
}

export function SearchBox({ value, onChange, placeholder = 'بحث…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className="input ps-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

// ───────── Misc ─────────
export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div>
        <h2 className="text-xl font-extrabold text-navy-900">{title}</h2>
        {sub && <p className="text-sm text-slate-500">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export function Empty({ text = 'لا توجد بيانات بعد' }: { text?: string }) {
  return (
    <div className="grid place-items-center py-12 text-center text-sm text-slate-500">
      <div><Inbox className="mx-auto mb-2 text-slate-300" size={32} />{text}</div>
    </div>
  )
}

export function Spinner() {
  return <div className="grid h-full min-h-[40vh] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-4 border-navy-100 border-t-navy-900" /></div>
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'red' | 'amber' | 'blue' }) {
  const t = { slate: 'bg-slate-100 text-slate-700', green: 'bg-brand-50 text-brand-600', red: 'bg-rose-50 text-rose-600', amber: 'bg-amber-50 text-amber-700', blue: 'bg-navy-50 text-navy-700' }[tone]
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${t}`}>{children}</span>
}

export function Stat({ label, value, tone = 'navy', sub }: { label: string; value: string; tone?: 'navy' | 'green' | 'red' | 'amber'; sub?: string }) {
  const c = { navy: 'text-navy-900', green: 'text-brand-600', red: 'text-rose-600', amber: 'text-amber-600' }[tone]
  return (
    <div className="card p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-extrabold tabular-nums ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 text-start font-bold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
      {items.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${value === k ? 'bg-navy-900 text-white' : 'text-slate-600'}`}>{l}</button>
      ))}
    </div>
  )
}

export function Locked({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg">
      <div className="card p-8 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-navy-50 text-navy-900">
          <Lock size={24} />
        </div>
        <p className="font-bold text-navy-900">{text}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  )
}

export function resolveBackTarget(historyIdx: unknown, pathname: string, fallbackTo = '/'): {
  show: boolean
  useHistoryBack: boolean
  fallbackTo: string
} {
  const idx = typeof historyIdx === 'number' && Number.isFinite(historyIdx) ? historyIdx : 0
  const useHistoryBack = idx > 0
  return {
    show: useHistoryBack || pathname !== fallbackTo,
    useHistoryBack,
    fallbackTo,
  }
}

export function BackButton({
  fallbackTo = '/',
  showAlways = false,
  label = 'رجوع',
  className = '',
}: {
  fallbackTo?: string
  showAlways?: boolean
  label?: string
  className?: string
}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const historyIdx =
    typeof window !== 'undefined' ? (window.history.state as { idx?: unknown } | null)?.idx : 0
  const target = resolveBackTarget(historyIdx, pathname, fallbackTo)

  if (!showAlways && !target.show) return null

  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => (target.useHistoryBack ? navigate(-1) : navigate(target.fallbackTo))}
      className={`btn-ghost !px-3 !py-1.5 print:hidden ${className}`.trim()}
    >
      <ArrowRight size={16} />
      <span>{label}</span>
    </button>
  )
}

