import { useMemo, useState } from 'react'
import { Undo2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { createReturn } from '../lib/ops'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Payment, Purchase, Sale, WithId } from '../lib/types'
import Invoice, { invoiceNumber, type InvoiceDoc } from '../components/Invoice'
import { Badge, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Table, Tabs, useToast } from '../components/ui'

type Filter = 'all' | 'sale' | 'purchase' | 'payment'

export default function Invoices() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const [pageLimit, setPageLimit] = useState(60)
  const { data: sales, loading } = useCol<Sale>('sales', { orderField: 'createdAt', limitCount: pageLimit })
  const { data: purchases } = useCol<Purchase>('purchases', { enabled: role !== 'sales', orderField: 'createdAt', limitCount: pageLimit })
  const { data: payments } = useCol<Payment>('payments', { orderField: 'createdAt', limitCount: pageLimit })
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filter>('all')
  const [view, setView] = useState<InvoiceDoc | null>(null)
  const [ret, setRet] = useState<WithId<Sale> | null>(null)
  const [qtys, setQtys] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const hasMore = sales.length >= pageLimit || purchases.length >= pageLimit || payments.length >= pageLimit

  const all = useMemo<InvoiceDoc[]>(() => [
    ...sales.map((d) => ({ type: 'sale', doc: d }) as InvoiceDoc),
    ...purchases.map((d) => ({ type: 'purchase', doc: d }) as InvoiceDoc),
    ...payments.map((d) => ({ type: 'payment', doc: d }) as InvoiceDoc),
  ].sort((a, b) => b.doc.createdAt - a.doc.createdAt), [sales, purchases, payments])

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const canReturn = role === 'owner' || role === 'manager' || role === 'sales'

  const name = (d: InvoiceDoc) => (d.type === 'sale' ? d.doc.customerName ?? 'زبون نقدي' : d.type === 'purchase' ? d.doc.supplierName : d.doc.partyName)
  const phone = (d: InvoiceDoc) => (d.type === 'sale' ? d.doc.customerPhone : d.type === 'purchase' ? d.doc.supplierPhone : d.doc.partyPhone) ?? ''
  const amt = (d: InvoiceDoc) => (d.type === 'payment' ? d.doc.amount : d.doc.total)
  const rows = all.filter((d) => (f === 'all' || d.type === f) && (!q.trim() || (invoiceNumber(d) + ' ' + name(d) + ' ' + phone(d)).toLowerCase().includes(q.trim().toLowerCase())))

  async function submitReturn() {
    if (!ret || !store || !user) return
    setBusy(true)
    try {
      const r = await createReturn(store.id, member?.name ?? user.uid, ret.id, qtys)
      audit(store.id, member?.name ?? user.uid, 'مرتجع', 'فاتورة', `S-${ret.number} • ${r.total}`)
      toast('تم تسجيل المرتجع وإعادته للمخزون'); setRet(null)
    } catch (e) { toast((e as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="الفواتير" sub="فواتير البيع والشراء وإيصالات التسديد">
        <Tabs value={f} onChange={setF} items={[['all', 'الكل'], ['sale', 'بيع'], ['purchase', 'شراء'], ['payment', 'تسديد']]} />
      </PageHead>
      <div className="mb-4 max-w-sm"><SearchBox value={q} onChange={setQ} placeholder="بحث برقم الفاتورة أو الاسم أو الهاتف" /></div>

      {rows.length === 0 ? <div className="card"><Empty text="لا توجد فواتير" /></div> : (
        <>
          <Table head={['الرقم', 'النوع', 'الاسم والهاتف', 'التاريخ', 'المبلغ', '']}>
            {rows.map((d) => (
              <tr key={d.type + d.doc.id} className="hover:bg-slate-50">
                <td className="cursor-pointer px-4 py-3 font-bold" dir="ltr" onClick={() => setView(d)}>{invoiceNumber(d)}</td>
                <td className="px-4 py-3"><Badge tone={d.type === 'sale' ? 'green' : d.type === 'purchase' ? 'blue' : 'amber'}>{d.type === 'sale' ? 'بيع' : d.type === 'purchase' ? 'شراء' : 'تسديد'}</Badge>{d.type === 'sale' && (d.doc.returnedTotal ?? 0) > 0 && <Badge tone="red">مرتجع</Badge>}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-navy-900">{name(d)}</div>
                  {phone(d) && <div className="text-xs text-slate-500" dir="ltr">{phone(d)}</div>}
                </td>
                <td className="px-4 py-3">{formatDateTime(d.doc.createdAt)}</td>
                <td className="px-4 py-3 font-bold">{formatMoney(amt(d), cur)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-end">
                  <button className="btn-ghost !px-3 !py-1.5" onClick={() => setView(d)}>عرض</button>
                  {d.type === 'sale' && canReturn && d.doc.items.some((i) => i.qty > (i.returned ?? 0)) && (
                    <button className="btn-ghost ms-1 !px-3 !py-1.5" onClick={() => { setRet(d.doc); setQtys(d.doc.items.map(() => 0)) }}><Undo2 size={14} /> مرتجع</button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          {hasMore && (
            <div className="mt-4 flex justify-center">
              <button type="button" className="btn-ghost" onClick={() => setPageLimit((n) => n + 60)}>
                عرض المزيد
              </button>
            </div>
          )}
        </>
      )}

      {view && <Invoice inv={view} onClose={() => setView(null)} />}
      {ret && (
        <Modal title={`مرتجع فاتورة S-${String(ret.number).padStart(4, '0')}`} onClose={() => setRet(null)}>
          <div className="space-y-3">
            {ret.items.map((i, k) => {
              const max = i.qty - (i.returned ?? 0)
              return (
                <div key={k} className="grid grid-cols-[1fr_100px] items-center gap-2">
                  <div className="text-sm"><b>{i.name}</b><div className="text-xs text-slate-500">أقصى كمية للإرجاع: {max}</div></div>
                  <NumInput value={qtys[k] ?? 0} onChange={(v) => setQtys(qtys.map((x, j) => (j === k ? Math.min(v, max) : x)))} disabled={max === 0} />
                </div>
              )
            })}
            <Field label="ملاحظة"><p className="text-xs text-slate-500">يعود المخزون تلقائياً. يُخصم قيمة المرتجع من دين الزبون أولاً، والباقي يخرج من الصندوق. الأرباح تُعدَّل تلقائياً.</p></Field>
            <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRet(null)}>إلغاء</button><button className="btn-brand" disabled={busy} onClick={submitReturn}>تأكيد المرتجع</button></div>
          </div>
        </Modal>
      )}
    </div>
  )
}
