import { useState, type FormEvent } from 'react'
import { updateDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { authError, useAuth } from '../lib/auth'
import { formatDisplayEmail } from '../lib/employeeId'
import { ROLE_LABELS } from '../lib/perms'
import { Field, PageHead, useToast } from '../components/ui'

export default function Profile() {
  const { user, profile, member, store, changePassword } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.name ?? '')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [next2, setNext2] = useState('')

  if (!user || !profile) return null

  async function saveName(e: FormEvent) {
    e.preventDefault()
    try {
      await updateDoc(doc(db, 'users', user!.uid), { name: name.trim() })
      if (profile!.storeId) await updateDoc(doc(db, 'stores', profile!.storeId, 'members', user!.uid), { name: name.trim() })
      toast('تم تحديث الملف الشخصي')
    } catch (err) { toast(authError(err), false) }
  }
  async function savePass(e: FormEvent) {
    e.preventDefault()
    if (next !== next2) return toast('تأكيد كلمة المرور غير مطابق', false)
    if (next.length < 6) return toast('كلمة المرور 6 أحرف على الأقل', false)
    try { await changePassword(cur, next); toast('تم تغيير كلمة المرور'); setCur(''); setNext(''); setNext2('') } catch (err) { toast(authError(err), false) }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHead title="ملفي الشخصي" sub={`${store?.name ?? ''} · ${member ? ROLE_LABELS[member.role] : ''}`} />
      <form onSubmit={saveName} className="card space-y-4 p-5">
        <Field label="الاسم"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="الحساب"><input className="input bg-slate-50" dir="ltr" readOnly value={formatDisplayEmail(profile.email)} /></Field>
        <button className="btn-brand">حفظ</button>
      </form>
      <form onSubmit={savePass} className="card space-y-4 p-5">
        <h3 className="font-extrabold text-navy-900">تغيير كلمة المرور</h3>
        <Field label="كلمة المرور الحالية"><input type="password" dir="ltr" className="input text-start" required value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
        <Field label="كلمة المرور الجديدة"><input type="password" dir="ltr" className="input text-start" required minLength={6} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="تأكيد كلمة المرور"><input type="password" dir="ltr" className="input text-start" required value={next2} onChange={(e) => setNext2(e.target.value)} /></Field>
        <button className="btn-primary">تغيير</button>
      </form>
    </div>
  )
}
