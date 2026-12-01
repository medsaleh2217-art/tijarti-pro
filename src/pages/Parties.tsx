import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, updateDoc } from 'firebase/firestore'
import { Plus, Pencil, Trash2, FileText, HandCoins, PlusCircle, Printer } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, scol, sdoc, useCol } from '../lib/db'
import { recordPayment } from '../lib/ops'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Party, Payment, Purchase, ReturnDoc, Sale, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Stat, Table, useToast } from '../components/ui'

type Kind = 'customer' | 'supplier'
const T = {
  customer: { title: 'الزبائن والديون', one: 'زبون', col: 'customers', debtLabel: 'دين الزبون', totalLabel: 'إجمالي مشترياته' },
  supplier: { title: 'الموردون', one: 'مورد', col: 'suppliers', debtLabel: 'مستحق للمورد', totalLabel: 'إجمالي المشتريات منه' },
} as const

interface Row { at: number; label: string; debit: number; credit: number; open?: () => void }

export default function Parties({ kind }: { kind: Kind }) {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const t = T[kind]
  const { data, loading } = useCol<Party>(t.col)
  const { data: sales } = useCol<Sale>('sales', kind === 'customer')
  const { data: purchases } = useCol<Purchase>('purchases', kind === 'supplier')
  const { data: payments } = useCol<Payment>('payments')
  const { data: returns } = useCol<ReturnDoc>('returns', kind === 'customer')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<{ id?: string; f: { name: string; phone: string; address: string; notes: string; products: string } } | null>(null)
  const [del, setDel] = useState<WithId<Party> | null>(null)
  const [view, setView] = useState<string | null>(null)
  const [pay, setPay] = useState<{ party: WithId<Party>; type: 'payment' | 'debt' } | null>(null)
  const [amount, setAmount] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const rows = data.filter((p) => !q.trim() || [p.name, p.phone].some((x) => x?.includes(q.trim())))
  const totalDebt = data.reduce((a, p) => a + p.debt, 0)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!edit || !store) return
    if (!edit.f.name.trim()) return toast('الاسم مطلوب', false)
    setBusy(true)
    try {
      const f = Object.fromEntries(Object.entries(edit.f).filter(([, v]) => v !== ''))
      if (edit.id) await updateDoc(sdoc(store.id, t.col, edit.id), { ...f, name: edit.f.name.trim(), ...(edit.f.phone ? {} : { phone: '' }) })
      else await addDoc(scol(store.id, t.col), { ...f, name: edit.f.name.trim(), debt: 0, createdAt: Date.now() })
      audit(store.id, who, edit.id ? 'تعديل' : 'إضافة', t.one, edit.f.name)
      toast('تم الحفظ'); setEdit(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store) return
    if (Math.abs(del.debt) > 0.001) { toast('لا يمكن الحذف: يوجد رصيد غير مسدَّد', false); return setDel(null) }
    try { await deleteDoc(sdoc(store.id, t.col, del.id)); audit(store.id, who, 'حذف', t.one, del.name); toast('تم الحذف') } catch (err) { toast((err as Error).message, false) }
    setDel(null)
  }

  async function submitPay(e: FormEvent) {
    e.preventDefault()
    if (!pay || !store) return
    setBusy(true)
    try {
      const p = await recordPayment(store.id, who, { kind, partyId: pay.party.id, type: pay.type, amount, note: note || undefined })
      audit(store.id, who, pay.type === 'payment' ? 'تسديد' : 'تسجيل دين', t.one, `${pay.party.name} • ${amount}`)
      toast('تم تسجيل العملية'); setPay(null); setAmount(0); setNote('')
      setInvoice({ type: 'payment', doc: p as WithId<Payment> })
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  const statement = (id: string): Row[] => {
    const r: Row[] = []
    if (kind === 'customer') {
      sales.filter((s) => s.customerId === id).forEach((s) => r.push({
        at: s.createdAt, label: `فاتورة بيع S-${String(s.number).padStart(4, '0')} (إجمالي ${formatMoney(s.total, cur)}، مدفوع ${formatMoney(s.paid, cur)})`,
        debit: s.remaining, credit: 0, open: () => setInvoice({ type: 'sale', doc: s }),
      }))
      returns.filter((x) => x.customerId === id && x.debtReduction > 0).forEach((x) => r.push({ at: x.createdAt, label: `مرتجع فاتورة S-${String(x.saleNumber).padStart(4, '0')}`, debit: 0, credit: x.debtReduction }))
    } else {
      purchases.filter((p) => p.supplierId === id).forEach((p) => r.push({
        at: p.createdAt, label: `فاتورة شراء P-${String(p.number).padStart(4, '0')} (إجمالي ${formatMoney(p.total, cur)}، مدفوع ${formatMoney(p.paid, cur)})`,
        debit: p.remaining, credit: 0, open: () => setInvoice({ type: 'purchase', doc: p }),
      }))
    }
    payments.filter((p) => p.partyId === id && p.kind === kind).forEach((p) => r.push({
      at: p.createdAt, label: `${p.type === 'payment' ? 'تسديد' : 'دين جديد'}${p.note ? ' — ' + p.note : ''}`,
      debit: p.type === 'debt' ? p.amount : 0, credit: p.type === 'payment' ? p.amount : 0, open: () => setInvoice({ type: 'payment', doc: p }),
    }))
    return r.sort((a, b) => a.at - b.at)
  }

  const viewing = data.find((p) => p.id === view)
  const vRows = viewing ? statement(viewing.id) : []
  const purchasedTotal = viewing
    ? kind === 'customer' ? sales.filter((s) => s.customerId === viewing.id).reduce((a, s) => a + s.total - (s.returnedTotal ?? 0), 0)
      : purchases.filter((p) => p.supplierId === viewing.id).reduce((a, p) => a + p.total, 0)
    : 0
  const paidTotal = viewing ? payments.filter((p) => p.partyId === viewing.id && p.type === 'payment').reduce((a, p) => a + p.amount, 0) : 0

  return (
    <div>
      <PageHead title={t.title} sub={`${data.length} ${t.one} · إجمالي الأرصدة ${formatMoney(totalDebt, cur)}`}>
        <button className="btn-brand" onClick={() => setEdit({ f: { name: '', phone: '', address: '', notes: '', products: '' } })}><Plus size={18} /> {t.one} جديد</button>
      </PageHead>
      <div className="mb-4 max-w-sm"><SearchBox value={q} onChange={setQ} placeholder="بحث بالاسم أو الهاتف" /></div>

      {rows.length === 0 ? <div className="card"><Empty text={data.length ? 'لا نتائج' : `لم تضف أي ${t.one} بعد`} /></div> : (
        <Table head={['الاسم', 'الهاتف', t.debtLabel, '']}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-bold text-navy-900">{p.name} {p.demo && <Badge>تجريبي</Badge>}</td>
              <td className="px-4 py-3" dir="ltr">{p.phone || '—'}</td>
              <td className="px-4 py-3">{p.debt > 0 ? <Badge tone="red">{formatMoney(p.debt, cur)}</Badge> : <Badge tone="green">لا دين</Badge>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                <button className="btn-ghost !px-3 !py-1.5" onClick={() => setView(p.id)}><FileText size={15} /> كشف الحساب</button>
                <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: p.id, f: { name: p.name, phone: p.phone ?? '', address: p.address ?? '', notes: p.notes ?? '', products: p.products ?? '' } })}><Pencil size={17} /></button>
                <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(p)}><Trash2 size={17} /></button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      {edit && (
        <Modal title={edit.id ? `تعديل ${t.one}` : `${t.one} جديد`} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="الاسم *"><input className="input" required value={edit.f.name} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, name: e.target.value } })} /></Field>
            <Field label="رقم الهاتف"><input dir="ltr" className="input text-start" value={edit.f.phone} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, phone: e.target.value } })} /></Field>
            <Field label="العنوان"><input className="input" value={edit.f.address} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, address: e.target.value } })} /></Field>
            {kind === 'supplier' && <Field label="المنتجات التي يوفرها"><input className="input" value={edit.f.products} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, products: e.target.value } })} /></Field>}
            <Field label="ملاحظات"><textarea className="input" rows={2} value={edit.f.notes} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, notes: e.target.value } })} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف ${t.one} «${del.name}»؟`} onYes={remove} onNo={() => setDel(null)} />}

      {viewing && (
        <Modal title={`كشف حساب: ${viewing.name}`} onClose={() => setView(null)} wide>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <Stat label={t.totalLabel} value={formatMoney(purchasedTotal, cur)} />
            <Stat label="إجمالي المسدَّد" value={formatMoney(paidTotal, cur)} tone="green" />
            <Stat label="الرصيد المتبقي" value={formatMoney(viewing.debt, cur)} tone={viewing.debt > 0 ? 'red' : 'green'} />
          </div>
          <div className="mb-4 flex flex-wrap gap-2 print:hidden">
            <button className="btn-brand" onClick={() => setPay({ party: viewing, type: 'payment' })} disabled={viewing.debt <= 0}><HandCoins size={17} /> تسجيل تسديد</button>
            <button className="btn-ghost" onClick={() => setPay({ party: viewing, type: 'debt' })}><PlusCircle size={17} /> تسجيل دين جديد</button>
            <button className="btn-ghost" onClick={() => window.print()}><Printer size={17} /> طباعة</button>
          </div>
          {vRows.length === 0 ? <Empty text="لا معاملات بعد" /> : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="p-2 text-start">التاريخ</th><th className="p-2 text-start">البيان</th><th className="p-2 text-start">عليه</th><th className="p-2 text-start">له/مسدَّد</th><th className="p-2 text-start">الرصيد</th></tr></thead>
                <tbody>
                  {(() => {
                    let bal = 0
                    return vRows.map((r, i) => {
                      bal = Math.round((bal + r.debit - r.credit) * 100) / 100
                      return (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="whitespace-nowrap p-2">{formatDateTime(r.at)}</td>
                          <td className="p-2">{r.open ? <button className="text-start text-navy-700 underline-offset-2 hover:underline" onClick={r.open}>{r.label}</button> : r.label}</td>
                          <td className="p-2 text-rose-600">{r.debit ? formatMoney(r.debit, cur) : ''}</td>
                          <td className="p-2 text-brand-600">{r.credit ? formatMoney(r.credit, cur) : ''}</td>
                          <td className="p-2 font-bold">{formatMoney(bal, cur)}</td>
                        </tr>
                      )
                    })
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {pay && (
        <Modal title={pay.type === 'payment' ? `تسجيل تسديد — ${pay.party.name}` : `تسجيل دين جديد — ${pay.party.name}`} onClose={() => setPay(null)}>
          <form onSubmit={submitPay} className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">الرصيد الحالي: <b>{formatMoney(pay.party.debt, cur)}</b></div>
            <Field label="المبلغ" hint={pay.type === 'payment' ? 'اكتب كامل الرصيد للتسديد الكامل' : undefined}><NumInput value={amount} onChange={setAmount} /></Field>
            {pay.type === 'payment' && <button type="button" className="text-sm font-bold text-navy-700" onClick={() => setAmount(pay.party.debt)}>تسديد كامل ({formatMoney(pay.party.debt, cur)})</button>}
            <Field label="ملاحظة"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setPay(null)}>إلغاء</button><button className="btn-brand" disabled={busy || amount <= 0}>تأكيد</button></div>
          </form>
        </Modal>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}
