import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Layout'
import { authError, useAuth } from '../lib/auth'
import { PWAInstallButton } from '../components/PWAControls'
import { BackButton, useToast } from '../components/ui'

type Mode = 'login' | 'register' | 'forgot'

const copy: Record<Mode, { title: string; cta: string }> = {
  login: { title: 'تسجيل الدخول', cta: 'دخول' },
  register: { title: 'إنشاء حساب لمحلك', cta: 'إنشاء الحساب' },
  forgot: { title: 'استعادة كلمة المرور', cta: 'إرسال رابط الاستعادة' },
}

export default function Auth({ mode }: { mode: Mode }) {
  const { title, cta } = copy[mode]
  const { user, login, loginWithGoogle, register, reset } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', store: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  if (user) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      if (mode === 'login') { await login(f.email.trim(), f.password); nav('/') }
      else if (mode === 'register') {
        if (!f.name.trim() || !f.store.trim()) throw new Error('أدخل اسمك واسم المحل')
        await register(f.name.trim(), f.store.trim(), f.email.trim(), f.password)
        nav('/')
      } else { await reset(f.email.trim()); toast('تم إرسال رابط استعادة كلمة المرور إلى بريدك'); nav('/login') }
    } catch (e2) { setErr(authError(e2)) } finally { setBusy(false) }
  }

  async function google() {
    setErr(''); setBusy(true)
    try {
      await loginWithGoogle()
      nav('/')
    } catch (e2) { setErr(authError(e2)) } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex">
        <div className="flex items-center justify-between">
          <Link to="/"><Logo light /></Link>
          <Link to="/" className="text-sm font-semibold text-navy-100 hover:text-white">التعرّف على النظام</Link>
        </div>
        <div className="max-w-md space-y-6">
          <div>
            <h2 className="text-3xl font-extrabold leading-snug">تجارتك بين يديك،<br />وحساباتك تحت السيطرة.</h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-100">
              نقطة بيع سريعة، متابعة لحظية للمخزون والديون، وحساب تلقائي لصافي الربح والصندوق بدون تعقيد.
            </p>
          </div>
          <div className="space-y-3 border-t border-white/15 pt-5 text-sm text-navy-100">
            <div><b className="text-white">لصاحب المحل:</b> سجّل عبر Google أو البريد لإنشاء متجر جديد وإدارة فواتيرك وموظفيك.</div>
            <div><b className="text-white">للموظف:</b> سجّل الدخول باسم المستخدم وكلمة المرور التي زوّدك بها مدير المحل.</div>
          </div>
        </div>
        <div className="text-sm text-navy-100">© Tijarti PRO</div>
      </div>

      <div className="grid place-items-center p-6">
        <form className="w-full max-w-sm space-y-4" onSubmit={submit}>
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <Link to="/"><Logo /></Link>
            <div className="flex items-center gap-2">
              <PWAInstallButton compact />
              <BackButton fallbackTo={mode === 'forgot' ? '/login' : '/'} showAlways />
            </div>
          </div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-extrabold text-navy-900">{title}</h1>
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'login' && 'أدخل بحساب Google أو بالبريد الإلكتروني / معرّف الموظف (username@رمز_المتجر).'}
                {mode === 'register' && 'أنشئ مساحة عمل مجانية لمتجرك في خطوة واحدة.'}
                {mode === 'forgot' && 'أدخل بريدك الإلكتروني الحقيقي لإرسال رابط تعيين كلمة مرور جديدة (الموظفون يراجعون مدير المتجر).'}
              </p>
            </div>
            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <PWAInstallButton compact />
              <BackButton fallbackTo={mode === 'forgot' ? '/login' : '/'} showAlways />
            </div>
          </div>

          {mode !== 'forgot' && (
            <>
              <button type="button" disabled={busy} onClick={google} className="btn-ghost w-full justify-center">
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
                </svg>
                المتابعة بحساب Google
              </button>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />أو<span className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          {mode === 'register' && (
            <>
              <div><label className="label">اسمك</label><input className="input" required placeholder="مثال: محمد سالم" autoComplete="name" value={f.name} onChange={set('name')} /></div>
              <div><label className="label">اسم المحل</label><input className="input" required placeholder="مثال: متجر البركة" value={f.store} onChange={set('store')} /></div>
            </>
          )}
          <div>
            <label className="label">{mode === 'login' ? 'البريد الإلكتروني أو معرّف الموظف' : 'البريد الإلكتروني'}</label>
            <input
              type={mode === 'login' ? 'text' : 'email'}
              required
              dir="ltr"
              placeholder={mode === 'login' ? 'owner@mail.com أو ahmed@k4m9x2' : 'owner@mail.com'}
              className="input text-start"
              autoComplete="username"
              value={f.email}
              onChange={set('email')}
            />
          </div>
          {mode !== 'forgot' && (
            <div><label className="label">كلمة المرور</label><input type="password" required minLength={6} dir="ltr" placeholder="••••••" className="input text-start" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} /></div>
          )}

          {err && <div className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{err}</div>}
          <button type="submit" disabled={busy} className="btn-brand w-full">{busy ? 'جارٍ التنفيذ…' : cta}</button>

          <div className="flex justify-between text-sm">
            {mode === 'login' ? (
              <>
                <Link to="/register" className="font-bold text-navy-700">حساب جديد</Link>
                <Link to="/forgot" className="text-slate-500">نسيت كلمة المرور؟</Link>
              </>
            ) : (
              <Link to="/login" className="font-bold text-navy-700">لدي حساب بالفعل</Link>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
