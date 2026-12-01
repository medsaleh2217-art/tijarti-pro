import { useState } from 'react'
import { Calendar, CalendarDays, CalendarRange, Download, FileSpreadsheet } from 'lucide-react'
import { ymd } from '../lib/calc'
import type { ExportPeriod, ExportScope } from '../lib/reportExport'
import { Modal } from './ui'

interface Props {
  target: 'xlsx' | 'pdf'
  reportLabel: string
  defaultFrom: string
  defaultTo: string
  busy?: boolean
  onClose: () => void
  onConfirm: (period: ExportPeriod) => void
}

export default function ExportPeriodModal({
  target,
  reportLabel,
  defaultFrom,
  defaultTo,
  busy = false,
  onClose,
  onConfirm,
}: Props) {
  const todayStr = ymd(Date.now())
  const [scope, setScope] = useState<ExportScope>('today')
  const [from, setFrom] = useState(defaultFrom || todayStr)
  const [to, setTo] = useState(defaultTo || todayStr)

  const invalidRange = scope === 'range' && (!from || !to || from > to)

  function submit() {
    if (invalidRange || busy) return
    if (scope === 'today') onConfirm({ scope: 'today' })
    else if (scope === 'all') onConfirm({ scope: 'all' })
    else onConfirm({ scope: 'range', from, to })
  }

  const options: Array<{
    key: ExportScope
    title: string
    sub: string
    icon: typeof Calendar
  }> = [
    {
      key: 'today',
      title: 'اليوم فقط',
      sub: `تصدير بيانات اليوم (${todayStr})`,
      icon: Calendar,
    },
    {
      key: 'all',
      title: 'جميع الأيام كلها',
      sub: 'تصدير كامل السجل لجميع الأيام السابقة واليوم',
      icon: CalendarDays,
    },
    {
      key: 'range',
      title: 'تحديد فترة (من – إلى)',
      sub: 'اختر تاريخ البداية وتاريخ النهاية يدوياً',
      icon: CalendarRange,
    },
  ]

  return (
    <Modal
      title={target === 'xlsx' ? `تصدير Excel — ${reportLabel}` : `تصدير PDF — ${reportLabel}`}
      onClose={busy ? () => undefined : onClose}
    >
      <div className="space-y-4">
        <p className="text-sm font-semibold text-slate-700">
          ما هي الفترة التي تريد تصديرها؟
        </p>

        <div role="radiogroup" aria-label="اختيار فترة التصدير" className="space-y-2.5">
          {options.map(({ key, title, sub, icon: Icon }) => {
            const active = scope === key
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setScope(key)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-start transition ${
                  active
                    ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                    active ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-navy-900">{title}</div>
                  <div className="text-xs text-slate-500">{sub}</div>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                    active ? 'border-brand-500 bg-brand-500 shadow-[inset_0_0_0_3px_#fff]' : 'border-slate-300'
                  }`}
                />
              </button>
            )
          })}
        </div>

        {scope === 'range' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="export-from" className="label text-xs">من تاريخ</label>
                <input
                  id="export-from"
                  type="date"
                  dir="ltr"
                  className="input bg-white text-start"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="export-to" className="label text-xs">إلى تاريخ</label>
                <input
                  id="export-to"
                  type="date"
                  dir="ltr"
                  className="input bg-white text-start"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </div>
            {invalidRange && (
              <p className="mt-2 text-xs font-semibold text-rose-600">
                تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn-brand" disabled={invalidRange || busy} onClick={submit}>
            {target === 'xlsx' ? <FileSpreadsheet size={17} /> : <Download size={17} />}
            <span>{busy ? 'جارٍ التصدير…' : target === 'xlsx' ? 'تصدير Excel' : 'تصدير PDF'}</span>
          </button>
        </div>
      </div>
    </Modal>
  )
}
