import { useState, type FormEvent } from 'react'
import { ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { addCashMove } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatDateTime, formatMoney } from '../lib/format'
import type { CashMove } from '../lib/types'
import { Badge, Empty, Field, Modal, NumInput, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

const KINDS: Record<string, string> = { sale: 'مبيعات نقدية', purchase: 'مشتريات', payment: 'تسديد دين', expense: 'مصروف', return: 'مرتجع', manual: 'يدوي', opening: 'رصيد افتتاحي' }

export default function Cash() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<CashMove>('cashMoves')
  const [open, setOpen] = useState<null | 'in' | 'out' | 'opening'>(null)
  const [amount, setAmount] = useState(0)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const sum = (f: (m: CashMove) => boolean) => r2(data.filter(f).reduce((a, m) => a + m.amount, 0))
  const opening = sum((m) => m.kind === 'opening')
  const inTotal = sum((m) => m.type === 'in' && m.kind !== 'opening')
  const outTotal = sum((m) => m.type === 'out')
  const balance = r2(opening + inTotal - outTotal)
  const manage = role === 'owner' || role === 'manager'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!open || !store) return
    if (!(amount > 0)) return toast('أدخل مبلغاً صحيحاً', false)
    if (open !== 'opening' && !reason.trim()) return toast('اذكر السبب', false)
    setBusy(true)
    try {
      await addCashMove(store.id, who, { type: open === 'out' ? 'out' : 'in', amount, reason: open === 'opening' ? 'رصيد افتتاحي' : reason.trim(), kind: open === 'opening' ? 'opening' : 'manual' })
      audit(store.id, who, 'حركة صندوق', open, `${amount} • ${reason}`)
      toast('تم تسجيل الحركة'); setOpen(null); setAmount(0); setReason('')
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="الصندوق" sub="كل حركة نقدية مسجّلة بتاريخها وسببها. المبيعات الآجلة لا تدخل الصندوق إلا عند السداد.">
        {manage && opening === 0 && <button className="btn-ghost" onClick={() => setOpen('opening')}>رصيد افتتاحي</button>}
        <button className="btn-ghost" onClick={() => setOpen('in')}><Plus size={16} /> إدخال مبلغ</button>
        <button className="btn-primary" onClick={() => setOpen('out')}><Plus size={16} /> إخراج مبلغ</button>
      </PageHead>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="الرصيد الافتتاحي" value={formatMoney(opening, cur)} />
        <Stat label="إجمالي الداخل" value={formatMoney(inTotal, cur)} tone="green" />
        <Stat label="إجمالي الخارج" value={formatMoney(outTotal, cur)} tone="red" />
        <Stat label="رصيد الصندوق الحالي" value={formatMoney(balance, cur)} tone={balance >= 0 ? 'navy' : 'red'} />
      </div>

      {data.length === 0 ? <div className="card"><Empty text="لا توجد حركات بعد" /></div> : (
        <Table head={['التاريخ', 'النوع', 'السبب', 'المبلغ', 'بواسطة']}>
          {data.map((m) => (
            <tr key={m.id}>
              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(m.createdAt)}</td>
              <td className="px-4 py-3"><Badge tone="blue">{KINDS[m.kind] ?? m.kind}</Badge></td>
              <td className="px-4 py-3">{m.reason}</td>
              <td className={`whitespace-nowrap px-4 py-3 font-bold ${m.type === 'in' ? 'text-brand-600' : 'text-rose-600'}`}>
                {m.type === 'in' ? <ArrowDownCircle size={14} className="me-1 inline" /> : <ArrowUpCircle size={14} className="me-1 inline" />}
                {formatMoney(m.amount, cur)}
              </td>
              <td className="px-4 py-3 text-slate-500">{m.by}</td>
            </tr>
          ))}
        </Table>
      )}

      {open && (
        <Modal title={open === 'opening' ? 'رصيد افتتاحي' : open === 'in' ? 'إدخال مبلغ إلى الصندوق' : 'إخراج مبلغ من الصندوق'} onClose={() => setOpen(null)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="المبلغ"><NumInput value={amount} onChange={setAmount} /></Field>
            {open !== 'opening' && <Field label="السبب *"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
