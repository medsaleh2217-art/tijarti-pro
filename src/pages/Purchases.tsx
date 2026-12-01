import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { createPurchase } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Party, Product, Purchase, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Empty, Field, Modal, NumInput, PageHead, Spinner, Table, useToast } from '../components/ui'

interface Line { productId: string; qty: number; price: number }

export default function Purchases() {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Purchase>('purchases')
  const { data: products } = useCol<Product>('products')
  const { data: suppliers } = useCol<Party>('suppliers')
  const [open, setOpen] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState<Line[]>([{ productId: '', qty: 1, price: 0 }])
  const [paid, setPaid] = useState(0)
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const total = r2(lines.reduce((a, l) => a + l.qty * l.price, 0))
  const upd = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...p } : l)))

  async function submit() {
    if (!store || !user) return
    const sup = suppliers.find((s) => s.id === supplierId)
    if (!sup) return toast('اختر المورد', false)
    const valid = lines.filter((l) => l.productId)
    if (!valid.length) return toast('أضف منتجاً واحداً على الأقل', false)
    setBusy(true)
    try {
      const p = await createPurchase(store.id, member?.name ?? user.uid, { supplier: { id: sup.id, name: sup.name }, items: valid, paid })
      audit(store.id, member?.name ?? user.uid, 'شراء', 'فاتورة', `P-${p.number} • ${p.total}`)
      toast('تم تسجيل الشراء وتحديث المخزون')
      setOpen(false); setLines([{ productId: '', qty: 1, price: 0 }]); setPaid(0); setSupplierId('')
      setInvoice({ type: 'purchase', doc: p as WithId<Purchase> })
    } catch (e) { toast((e as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="المشتريات" sub="تسجيل مشتريات الموردين — يُحدَّث المخزون وتكلفة المنتج تلقائياً">
        <button className="btn-brand" onClick={() => setOpen(true)}><Plus size={18} /> عملية شراء جديدة</button>
      </PageHead>

      {data.length === 0 ? <div className="card"><Empty text="لا توجد مشتريات بعد" /></div> : (
        <Table head={['الفاتورة', 'المورد', 'التاريخ', 'الإجمالي', 'المدفوع', 'المتبقي']}>
          {data.map((p) => (
            <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setInvoice({ type: 'purchase', doc: p })}>
              <td className="px-4 py-3 font-bold" dir="ltr">P-{String(p.number).padStart(4, '0')}</td>
              <td className="px-4 py-3">{p.supplierName}</td>
              <td className="px-4 py-3">{formatDateTime(p.createdAt)}</td>
              <td className="px-4 py-3 font-bold">{formatMoney(p.total, cur)}</td>
              <td className="px-4 py-3">{formatMoney(p.paid, cur)}</td>
              <td className={`px-4 py-3 ${p.remaining > 0 ? 'font-bold text-rose-600' : ''}`}>{formatMoney(p.remaining, cur)}</td>
            </tr>
          ))}
        </Table>
      )}

      {open && (
        <Modal title="عملية شراء جديدة" onClose={() => setOpen(false)} wide>
          <div className="space-y-4">
            <Field label="المورد *">
              <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">— اختر المورد —</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {suppliers.length === 0 && <p className="mt-1 text-xs text-amber-700">أضف مورداً أولاً من صفحة الموردين.</p>}
            </Field>
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_80px_100px_auto] items-end gap-2">
                  <Field label={i === 0 ? 'المنتج' : ''}>
                    <select className="input" value={l.productId} onChange={(e) => { const p = products.find((x) => x.id === e.target.value); upd(i, { productId: e.target.value, price: p?.buy ?? 0 }) }}>
                      <option value="">— اختر —</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </Field>
                  <Field label={i === 0 ? 'الكمية' : ''}><NumInput value={l.qty} onChange={(v) => upd(i, { qty: v })} /></Field>
                  <Field label={i === 0 ? 'سعر الشراء' : ''}><NumInput value={l.price} onChange={(v) => upd(i, { price: v })} /></Field>
                  <button aria-label="حذف" className="mb-2 p-2 text-slate-400 hover:text-rose-600" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, k) => k !== i) : ls))}><Trash2 size={17} /></button>
                </div>
              ))}
              <button className="btn-ghost" onClick={() => setLines([...lines, { productId: '', qty: 1, price: 0 }])}><Plus size={16} /> إضافة منتج</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 text-sm">الإجمالي<div className="text-lg font-extrabold text-navy-900">{formatMoney(total, cur)}</div></div>
              <Field label="المبلغ المدفوع"><NumInput value={paid} onChange={setPaid} /></Field>
              <div className="rounded-xl bg-slate-50 p-3 text-sm">المتبقي (دين للمورد)<div className="text-lg font-extrabold text-rose-600">{formatMoney(Math.max(0, r2(total - paid)), cur)}</div></div>
            </div>
            <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setOpen(false)}>إلغاء</button><button className="btn-brand" disabled={busy} onClick={submit}>{busy ? 'جارٍ الحفظ…' : 'حفظ الشراء'}</button></div>
          </div>
        </Modal>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}
