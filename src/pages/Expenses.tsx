import { useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Paperclip } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, imageToDataUrl, useCol } from '../lib/db'
import { removeExpense, saveExpense } from '../lib/ops'
import { EXPENSE_CATEGORIES } from '../lib/perms'
import { ymd } from '../lib/calc'
import { formatDate, formatMoney } from '../lib/format'
import type { Expense, WithId } from '../lib/types'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

const blank = () => ({ category: EXPENSE_CATEGORIES[0], amount: 0, description: '', date: ymd(Date.now()), receipt: '' })

export default function Expenses() {
  const { store, user, member, role } = useAuth()
  const canManage = role === 'owner' || role === 'manager' || role === 'accountant'
  const toast = useToast()
  const { data, loading } = useCol<Expense>('expenses')
  const [edit, setEdit] = useState<{ id?: string; createdAt?: number; f: ReturnType<typeof blank> } | null>(null)
  const [del, setDel] = useState<WithId<Expense> | null>(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [img, setImg] = useState<string | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const rows = data.filter((e) => !filter || e.category === filter).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const month = ymd(Date.now()).slice(0, 7)
  const monthTotal = data.filter((e) => e.date.startsWith(month)).reduce((a, e) => a + e.amount, 0)
  const total = rows.reduce((a, e) => a + e.amount, 0)

  async function save(ev: FormEvent) {
    ev.preventDefault()
    if (!edit || !store) return
    if (!(edit.f.amount > 0)) return toast('أدخل مبلغاً صحيحاً', false)
    setBusy(true)
    try {
      const f = edit.f
      const e: Expense = { category: f.category, amount: f.amount, date: f.date, createdAt: edit.createdAt ?? Date.now(), ...(f.description ? { description: f.description } : {}), ...(f.receipt ? { receipt: f.receipt } : {}) }
      await saveExpense(store.id, who, e, edit.id)
      audit(store.id, who, edit.id ? 'تعديل' : 'إضافة', 'مصروف', `${f.category} • ${f.amount}`)
      toast('تم حفظ المصروف'); setEdit(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store) return
    try { await removeExpense(store.id, del.id); audit(store.id, who, 'حذف', 'مصروف', `${del.category} • ${del.amount}`); toast('تم الحذف') } catch (err) { toast((err as Error).message, false) }
    setDel(null)
  }

  return (
    <div>
      <PageHead title="المصاريف" sub="تُخصم المصاريف من الصندوق تلقائياً وتدخل في حساب صافي الربح">
        <button className="btn-brand" onClick={() => setEdit({ f: blank() })}><Plus size={18} /> مصروف جديد</button>
      </PageHead>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="مصاريف هذا الشهر" value={formatMoney(monthTotal, cur)} tone="amber" />
        <Stat label={filter ? `إجمالي «${filter}»` : 'إجمالي كل المصاريف'} value={formatMoney(total, cur)} />
        <div className="card p-4"><label className="label">تصفية بالتصنيف</label>
          <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">كل التصنيفات</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
      </div>

      {rows.length === 0 ? <div className="card"><Empty text="لا توجد مصاريف" /></div> : (
        <Table head={['التاريخ', 'التصنيف', 'الوصف', 'المبلغ', '']}>
          {rows.map((e) => (
            <tr key={e.id}>
              <td className="px-4 py-3">{formatDate(e.date)}</td>
              <td className="px-4 py-3"><Badge tone="blue">{e.category}</Badge> {e.demo && <Badge>تجريبي</Badge>}</td>
              <td className="px-4 py-3">{e.description || '—'} {e.receipt && <button aria-label="الإيصال" className="text-navy-700" onClick={() => setImg(e.receipt!)}><Paperclip size={14} className="inline" /></button>}</td>
              <td className="px-4 py-3 font-bold text-rose-600">{formatMoney(e.amount, cur)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                {canManage && (
                  <>
                    <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: e.id, createdAt: e.createdAt, f: { category: e.category, amount: e.amount, description: e.description ?? '', date: e.date, receipt: e.receipt ?? '' } })}><Pencil size={17} /></button>
                    <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(e)}><Trash2 size={17} /></button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {edit && (
        <Modal title={edit.id ? 'تعديل مصروف' : 'مصروف جديد'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="التصنيف"><select className="input" value={edit.f.category} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, category: e.target.value } })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="القيمة"><NumInput value={edit.f.amount} onChange={(v) => setEdit({ ...edit, f: { ...edit.f, amount: v } })} /></Field>
            <Field label="التاريخ"><input type="date" dir="ltr" className="input text-start" required value={edit.f.date} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, date: e.target.value } })} /></Field>
            <Field label="الوصف"><input className="input" value={edit.f.description} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, description: e.target.value } })} /></Field>
            <Field label="صورة الإيصال (اختياري)">
              <input
                type="file"
                accept="image/*"
                className="text-sm"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  try {
                    const receipt = await imageToDataUrl(f, 700, 0.6)
                    setEdit({ ...edit, f: { ...edit.f, receipt } })
                  } catch (err) {
                    toast((err as Error).message || 'تعذر قراءة الصورة', false)
                  }
                }}
              />
              {edit.f.receipt && <img src={edit.f.receipt} alt="" loading="lazy" className="mt-2 h-20 rounded-lg" />}
            </Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text="حذف هذا المصروف؟ سيُحذف قيده من الصندوق أيضاً." onYes={remove} onNo={() => setDel(null)} />}
      {img && <Modal title="صورة الإيصال" onClose={() => setImg(null)}><img src={img} alt="" loading="lazy" className="mx-auto max-h-[70vh] rounded-lg" /></Modal>}
    </div>
  )
}
