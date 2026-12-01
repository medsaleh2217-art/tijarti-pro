import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth'
import { updateDoc, writeBatch, doc } from 'firebase/firestore'
import { db, secondaryAuth } from '../lib/firebase'
import { Plus, Trash2, Power } from 'lucide-react'
import { useAuth, authError } from '../lib/auth'
import { audit, sdoc, useCol } from '../lib/db'
import { buildEmployeeEmail, buildEmployeeLoginHandle, formatDisplayEmail, storeEmployeeTag } from '../lib/employeeId'
import { ROLE_LABELS } from '../lib/perms'
import type { Member, Role, WithId } from '../lib/types'
import { PlanGate } from '../components/Guard'
import { Badge, Confirm, Empty, Field, Modal, PageHead, Spinner, Table, useToast } from '../components/ui'

const ASSIGNABLE: Role[] = ['manager', 'sales', 'inventory', 'accountant']
const DESC: Record<Role, string> = {
  owner: 'كل الصلاحيات',
  manager: 'كل شيء عدا الاشتراك',
  sales: 'المبيعات والزبائن والفواتير والمنتجات والمصاريف والتقرير اليومي',
  inventory: 'المنتجات والمشتريات والموردين والمصاريف والتقرير اليومي',
  accountant: 'المصاريف والتقارير والصندوق والفواتير والمشتريات والمنتجات',
}

export default function Employees() {
  const { store, user, member, plan, role } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Member>('members')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'sales' as Role })
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<WithId<Member> | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!store || !user) return
    const username = f.username.trim().toLowerCase()
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return toast('اسم المستخدم: 3–30 حرفاً لاتينياً أو أرقاماً (a-z 0-9 . _ -)', false)
    if (f.password.length < 6) return toast('كلمة المرور 6 أحرف على الأقل', false)
    setBusy(true)
    const sa = secondaryAuth()
    try {
      const email = buildEmployeeEmail(username, store.id)
      const loginHandle = buildEmployeeLoginHandle(username, store.id)
      const cred = await createUserWithEmailAndPassword(sa, email, f.password)
      const uid = cred.user.uid
      const now = Date.now()
      const b = writeBatch(db)
      b.set(doc(db, 'users', uid), { name: f.name.trim(), email, storeId: store.id, createdAt: now })
      b.set(sdoc(store.id, 'members', uid), { name: f.name.trim(), email, role: f.role, active: true, createdAt: now })
      await b.commit()
      audit(store.id, member?.name ?? user.uid, 'إضافة', 'موظف', `${f.name} • ${ROLE_LABELS[f.role]}`)
      toast(`تم إنشاء حساب الموظف. معرّف الدخول: ${loginHandle}`)
      setOpen(false); setF({ name: '', username: '', password: '', role: 'sales' })
    } catch (err) {
      toast((err as { code?: string }).code === 'auth/email-already-in-use' ? 'اسم المستخدم مستخدم داخل هذا المتجر، اختر اسماً آخر' : authError(err), false)
    } finally { await signOut(sa).catch(() => undefined); setBusy(false) }
  }

  const setRole = (m: WithId<Member>, r: Role) => updateDoc(sdoc(store.id, 'members', m.id), { role: r }).then(() => audit(store.id, member?.name ?? user.uid, 'تغيير صلاحية', 'موظف', `${m.name} → ${ROLE_LABELS[r]}`)).catch((e) => toast(authError(e), false))
  const toggle = (m: WithId<Member>) => updateDoc(sdoc(store.id, 'members', m.id), { active: !m.active }).then(() => { audit(store.id, member?.name ?? user.uid, m.active ? 'تعطيل' : 'تفعيل', 'موظف', m.name); toast(m.active ? 'تم تعطيل الحساب' : 'تم تفعيل الحساب') }).catch((e) => toast(authError(e), false))
  async function remove() {
    if (!del || !store || !user) return
    try {
      const b = writeBatch(db)
      b.delete(sdoc(store.id, 'members', del.id))
      b.update(doc(db, 'users', del.id), { disabled: true })
      await b.commit()
      audit(store.id, member?.name ?? user.uid, 'حذف', 'موظف', del.name); toast('تم حذف الموظف')
    } catch (e) { toast(authError(e), false) }
    setDel(null)
  }

  return (
    <PlanGate ok={plan.features.employees} text="إدارة الموظفين متاحة في الباقة الاحترافية وما فوق">
      <PageHead title="الموظفون والصلاحيات" sub={`رمز دخول موظفي متجرك: @${storeEmployeeTag(store.id)} — كل موظف يرى فقط ما تسمح له صلاحيته`}>
        <button className="btn-brand" onClick={() => setOpen(true)}><Plus size={18} /> موظف جديد</button>
      </PageHead>
      {data.length === 0 ? <div className="card"><Empty /></div> : (
        <Table head={['الاسم', 'معرّف الدخول', 'الصلاحية', 'الحالة', '']}>
          {data.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3 font-bold text-navy-900">{m.name}</td>
              <td className="px-4 py-3 font-mono text-xs" dir="ltr">{formatDisplayEmail(m.email)}</td>
              <td className="px-4 py-3">
                {m.role === 'owner' || m.id === user.uid ? <Badge tone="blue">{ROLE_LABELS[m.role]}</Badge> : (
                  <select className="input !w-auto !py-1.5" value={m.role} onChange={(e) => setRole(m, e.target.value as Role)}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
                )}
              </td>
              <td className="px-4 py-3">{m.active ? <Badge tone="green">مفعّل</Badge> : <Badge tone="red">معطّل</Badge>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                {m.role !== 'owner' && m.id !== user.uid && role && (
                  <>
                    <button aria-label="تفعيل/تعطيل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => toggle(m)}><Power size={17} /></button>
                    <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(m)}><Trash2 size={17} /></button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <div className="card mt-4 p-4 text-sm text-slate-600">
        <b className="text-navy-900">الصلاحيات:</b>
        <ul className="mt-2 space-y-1">{ASSIGNABLE.map((r) => <li key={r}>• <b>{ROLE_LABELS[r]}</b>: {DESC[r]}</li>)}</ul>
      </div>

      {open && (
        <Modal title="موظف جديد" onClose={() => setOpen(false)}>
          <form onSubmit={create} className="space-y-4">
            <Field label="اسم الموظف"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="اسم المستخدم" hint={`يدخل الموظف بصيغة: ${f.username.trim().toLowerCase() || 'ahmed'}@${storeEmployeeTag(store.id)}`}><input dir="ltr" className="input text-start" required value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
            <Field label="كلمة المرور"><input type="password" dir="ltr" className="input text-start" required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Field label="الصلاحية"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]} — {DESC[r]}</option>)}</select></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>إلغاء</button><button className="btn-brand" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف الموظف «${del.name}» وإلغاء وصوله؟`} onYes={remove} onNo={() => setDel(null)} />}
    </PlanGate>
  )
}
