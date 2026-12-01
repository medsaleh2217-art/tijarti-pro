import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { collection, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { LogOut, Plus, RotateCcw, Store, Trash2 } from 'lucide-react'
import { auth, db } from '../lib/firebase'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { getStoreExpiry, useAuth } from '../lib/auth'
import {
  DEFAULT_PAYMENT_METHODS,
  MAX_PAYMENT_METHODS,
  addCalendarMonths,
  calcSubscriptionPeriod,
  getRequestPeriod,
  isRequestExpired,
  isStorePlanExpired,
  resolvePaymentMethods,
  sanitizePaymentMethods,
} from '../lib/subscription'
import { DEFAULT_PLANS, normalizePlan } from '../lib/perms'
import { formatDisplayEmail } from '../lib/employeeId'
import { formatDate, formatDateTime, formatMoney } from '../lib/format'
import type { Complaint, PaymentMethodAccount, PlatformSettings, Plan, StoreDoc, SubRequest, UserProfile, WithId } from '../lib/types'
import { Logo } from '../components/Layout'
import { BackButton, Badge, Confirm, Empty, Field, Modal, NumInput, Spinner, Stat, Table, Tabs, useToast } from '../components/ui'

type Tab = 'overview' | 'requests' | 'stores' | 'users' | 'plans' | 'complaints' | 'settings' | 'activity'

function useAll<T>(name: string, on: boolean) {
  const [d, setD] = useState<WithId<T>[]>([])
  useEffect(() => {
    if (!on || !auth?.currentUser) return
    return onSnapshot(
      collection(db, name),
      (s) => setD(s.docs.map((x) => ({ ...(x.data() as T), id: x.id }))),
      (e) => {
        setD([])
        if (!auth?.currentUser) return
        try { handleFirestoreError(e, OperationType.LIST, name) } catch { /* logged */ }
      },
    )
  }, [name, on])
  return d
}

export default function Admin() {
  const { user, loading, isAdmin, logout, plans } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('overview')
  const stores = useAll<StoreDoc>('stores', isAdmin)
  const users = useAll<UserProfile>('users', isAdmin)
  const reqs = useAll<SubRequest>('subRequests', isAdmin)
  const complaints = useAll<Complaint>('complaints', isAdmin)
  const [settings, setSettings] = useState<PlatformSettings>({})
  const [methodsDraft, setMethodsDraft] = useState<PaymentMethodAccount[]>(() => resolvePaymentMethods())
  const [planDraft, setPlanDraft] = useState<Plan[]>([])
  const [rejectReq, setRejectReq] = useState<WithId<SubRequest> | null>(null)
  const [rejectNote, setRejectNote] = useState('')
  const [replyComp, setReplyComp] = useState<WithId<Complaint> | null>(null)
  const [replyText, setReplyText] = useState('')
  const [confirmDisableStore, setConfirmDisableStore] = useState<WithId<StoreDoc> | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (isAdmin && auth?.currentUser) {
      return onSnapshot(
        doc(db, 'settings', 'platform'),
        (s) => {
          const data = (s.data() as PlatformSettings) ?? {}
          setSettings(data)
          setMethodsDraft(resolvePaymentMethods(data))
        },
        (e) => {
          if (!auth?.currentUser) return
          try { handleFirestoreError(e, OperationType.GET, 'settings/platform') } catch { /* logged */ }
        },
      )
    }
  }, [isAdmin])
  useEffect(() => { setPlanDraft(plans.map((p) => ({ ...p, features: { ...p.features } }))) }, [plans])

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/" replace />

  const approved = reqs.filter((r) => r.status === 'approved')
  const revenue = approved.reduce((a, r) => a + r.amount, 0)
  const pending = reqs.filter((r) => r.status === 'pending').sort((a, b) => a.createdAt - b.createdAt)
  const err = (e: unknown, path = 'admin') => {
    if ((e as { code?: string })?.code === 'permission-denied') {
      try { handleFirestoreError(e, OperationType.WRITE, path) } catch { /* logged */ }
    }
    toast((e as Error).message, false)
  }

  async function decide(r: WithId<SubRequest>, ok: boolean, adminNote = '') {
    try {
      const b = writeBatch(db)
      const decidedAt = Date.now()
      if (ok) {
        const officialPlan = plans.find((p) => p.id === r.planId)
        if (!officialPlan || officialPlan.id === 'free') {
          toast('معرّف الباقة في هذا الطلب غير صالح للتفعيل', false)
          return
        }
        const st = stores.find((s) => s.id === r.storeId)
        const period = calcSubscriptionPeriod(st, officialPlan.id, r.months, decidedAt)
        b.update(doc(db, 'subRequests', r.id), {
          status: 'approved',
          decidedAt,
          startsAt: period.startsAt,
          expiresAt: period.expiresAt,
          ...(adminNote ? { adminNote } : {}),
        })
        b.update(doc(db, 'stores', r.storeId), {
          planId: officialPlan.id,
          planStartsAt: period.startsAt,
          planExpiresAt: period.expiresAt,
          planExpires: period.expiresAt,
        })
      } else {
        b.update(doc(db, 'subRequests', r.id), {
          status: 'rejected',
          decidedAt,
          ...(adminNote ? { adminNote } : {}),
        })
      }
      await b.commit(); toast(ok ? 'تم تفعيل الباقة' : 'تم رفض الطلب')
    } catch (e) { err(e, ok ? `subRequests/${r.id} -> stores/${r.storeId}` : `subRequests/${r.id}`) }
  }

  async function savePlans() {
    if (planDraft.some((p) => !p.name.trim())) return toast('اسم الباقة مطلوب', false)
    try {
      const b = writeBatch(db)
      const normalizedList = planDraft.map((p) => normalizePlan(p))
      normalizedList.forEach((p) => {
        b.set(doc(db, 'plans', p.id), {
          name: p.name.slice(0, 80),
          price: p.price,
          maxProducts: p.maxProducts,
          description: (p.description ?? '').trim().slice(0, 500),
          features: {
            suppliers: Boolean(p.features?.suppliers),
            employees: Boolean(p.features?.employees),
            fullReports: Boolean(p.features?.fullReports),
            backup: Boolean(p.features?.backup),
            advancedInvoices: Boolean(p.features?.advancedInvoices),
            aiSales: Boolean(p.features?.aiSales),
          },
        })
      })
      await b.commit()
      setPlanDraft(normalizedList)
      toast('تم حفظ الباقات')
    } catch (e) { err(e, 'plans') }
  }
  const patchPlan = (i: number, p: Partial<Plan>) => setPlanDraft((d) => d.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const tabs: [Tab, string][] = [['overview', 'نظرة عامة'], ['requests', `الطلبات${pending.length ? ` (${pending.length})` : ''}`], ['stores', 'المتاجر'], ['users', 'المستخدمون'], ['plans', 'الباقات'], ['complaints', 'الشكاوى'], ['settings', 'الإعدادات'], ['activity', 'النشاط']]

  return (
    <div className="min-h-full">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-navy-900 px-4 py-3 text-white lg:px-8">
        <div className="flex items-center gap-4"><Logo light /><Badge tone="green">مدير المنصة</Badge></div>
        <div className="flex items-center gap-2">
          <BackButton fallbackTo="/" showAlways className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20" />
          <Link to="/" className="btn-ghost !py-1.5"><Store size={16} /> متجري</Link>
          <button className="btn-ghost !py-1.5" onClick={logout}><LogOut size={16} /> خروج</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 p-4 lg:p-8">
        <div className="overflow-x-auto"><Tabs value={tab} onChange={setTab} items={tabs} /></div>

        {tab === 'overview' && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="إجمالي المستخدمين" value={String(users.length)} />
            <Stat label="المتاجر المسجلة" value={String(stores.length)} />
            <Stat label="المتاجر النشطة" value={String(stores.filter((s) => s.status === 'active').length)} tone="green" />
            <Stat label="اشتراكات مدفوعة سارية" value={String(stores.filter((s) => s.planId !== 'free' && !isStorePlanExpired(s, now) && (getStoreExpiry(s) ?? 0) > now).length)} />
            <Stat label="الإيرادات (طلبات مقبولة)" value={formatMoney(revenue, 'MRU')} tone="green" />
            <Stat label="طلبات قيد المراجعة" value={String(pending.length)} tone="amber" />
            <Stat label="شكاوى مفتوحة" value={String(complaints.filter((c) => c.status === 'open').length)} tone="red" />
            <Stat label="متاجر معطلة" value={String(stores.filter((s) => s.status === 'disabled').length)} />
          </div>
        )}

        {tab === 'requests' && (reqs.length === 0 ? <div className="card"><Empty text="لا توجد طلبات" /></div> : (
          <Table head={['المتجر', 'الباقة', 'تاريخ البداية', 'تاريخ الانتهاء', 'المبلغ', 'الرمز (رقم المرسل)', 'الحالة', '']}>
            {[...reqs].sort((a, b) => b.createdAt - a.createdAt).map((r) => {
              const period = getRequestPeriod(r)
              const expired = isRequestExpired(r, now)
              const officialPlan = plans.find((p) => p.id === r.planId)
              const expectedAmount = officialPlan ? officialPlan.price * r.months : null
              const planMismatch = !officialPlan || officialPlan.id === 'free' || r.planName !== officialPlan.name || (expectedAmount !== null && r.amount < expectedAmount)
              return (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold">{r.storeName}<div className="text-xs font-normal text-slate-500">{r.ownerName}</div></td>
                  <td className="px-4 py-3">
                    <div>{officialPlan ? officialPlan.name : r.planId} · {r.months} شهر</div>
                    {officialPlan && r.planName !== officialPlan.name && (
                      <div className="text-xs font-semibold text-rose-600">النص المرسل: {r.planName}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatDate(period.startsAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-navy-900">{formatDate(period.expiresAt)}</td>
                  <td className="px-4 py-3">
                    <div>{formatMoney(r.amount, 'MRU')}</div>
                    {expectedAmount !== null && r.amount < expectedAmount && (
                      <div className="text-xs font-semibold text-rose-600">المتوقع: {formatMoney(expectedAmount, 'MRU')}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-bold text-navy-900"><span dir="ltr">{r.reference}</span>{r.note && <div className="text-xs font-normal text-slate-500">{r.note}</div>}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</Badge>
                      {expired && <Badge tone="red">منتهي</Badge>}
                      {planMismatch && <Badge tone="red">تنبيه: تحقق من الباقة والمبلغ</Badge>}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-end">{r.status === 'pending' && <><button className="btn-brand !px-3 !py-1.5" onClick={() => decide(r, true)}>تحقق وفعّل</button> <button className="btn-ghost !px-3 !py-1.5" onClick={() => { setRejectReq(r); setRejectNote('') }}>رفض</button></>}</td>
                </tr>
              )
            })}
          </Table>
        ))}

        {tab === 'stores' && (stores.length === 0 ? <div className="card"><Empty text="لا توجد متاجر مسجلة" /></div> : (
          <Table head={['المتجر', 'الباقة', 'تاريخ البداية', 'تاريخ الانتهاء', 'الحالة', '']}>
            {[...stores].sort((a, b) => b.createdAt - a.createdAt).map((s) => {
              const exp = getStoreExpiry(s)
              const expired = isStorePlanExpired(s, now)
              return (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-bold">{s.name}<div className="text-xs font-normal text-slate-500">{formatDate(s.createdAt)}</div></td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`تغيير باقة ${s.name}`}
                      className="input !w-auto !py-1.5"
                      value={expired ? 'free' : s.planId}
                      onChange={(e) => {
                        const ts = Date.now()
                        const isFree = e.target.value === 'free'
                        const nextStarts = isFree ? null : ts
                        const nextExp = isFree ? null : addCalendarMonths(ts, 1)
                        updateDoc(doc(db, 'stores', s.id), { planId: e.target.value, planStartsAt: nextStarts, planExpiresAt: nextExp, planExpires: nextExp }).then(() => toast('تم تحديث الباقة')).catch((ex) => err(ex, `stores/${s.id}`))
                      }}
                    >
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    {expired && <div className="mt-1 text-xs font-semibold text-amber-700">اشتراك منتهي (عاد للمجانية)</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{s.planStartsAt ? formatDate(s.planStartsAt) : '—'}</td>
                  <td className="whitespace-nowrap px-4 py-3">{exp ? formatDate(exp) : '—'}</td>
                  <td className="px-4 py-3">{s.status === 'active' ? <Badge tone="green">نشط</Badge> : <Badge tone="red">معطل</Badge>}</td>
                  <td className="px-4 py-3 text-end">
                    <button
                      className="btn-ghost !px-3 !py-1.5"
                      onClick={() => {
                        if (s.status === 'active' && s.ownerId === user.uid) {
                          setConfirmDisableStore(s)
                          return
                        }
                        updateDoc(doc(db, 'stores', s.id), { status: s.status === 'active' ? 'disabled' : 'active' })
                          .then(() => toast('تم التحديث'))
                          .catch((ex) => err(ex, `stores/${s.id}`))
                      }}
                    >
                      {s.status === 'active' ? 'تعطيل' : 'تفعيل'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </Table>
        ))}

        {tab === 'users' && (users.length === 0 ? <div className="card"><Empty text="لا يوجد مستخدمون" /></div> : (
          <Table head={['الاسم', 'الحساب', 'المتجر', 'الحالة', '']}>
            {[...users].sort((a, b) => b.createdAt - a.createdAt).map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-bold">{u.name}</td>
                <td className="px-4 py-3" dir="ltr">{formatDisplayEmail(u.email)}</td>
                <td className="px-4 py-3">{stores.find((s) => s.id === u.storeId)?.name ?? '—'}</td>
                <td className="px-4 py-3">{u.disabled ? <Badge tone="red">معطل</Badge> : <Badge tone="green">نشط</Badge>}</td>
                <td className="px-4 py-3 text-end">
                  {u.id === user.uid && !u.disabled ? (
                    <span className="text-xs font-semibold text-slate-400">حسابك الحالي</span>
                  ) : (
                    <button className="btn-ghost !px-3 !py-1.5" onClick={() => updateDoc(doc(db, 'users', u.id), { disabled: !u.disabled }).then(() => toast('تم التحديث')).catch((ex) => err(ex, `users/${u.id}`))}>
                      {u.disabled ? 'تفعيل' : 'تعطيل'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ))}

        {tab === 'plans' && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              {planDraft.map((p, i) => {
                const limitHint = p.id === 'free' ? 'الحد الأقصى للمجانية: 10 منتجات' : p.id === 'pro' ? 'الحد الأقصى للاحترافية: 500 منتج' : '-1 = غير محدود'
                return (
                  <div key={p.id} className="card space-y-3 p-4">
                    <Field label="اسم الباقة"><input className="input" value={p.name} onChange={(e) => patchPlan(i, { name: e.target.value })} /></Field>
                    <Field label="السعر الشهري (MRU)"><NumInput value={p.price} onChange={(v) => patchPlan(i, { price: v })} /></Field>
                    <Field label="حد المنتجات" hint={limitHint}>
                      <NumInput
                        value={p.maxProducts}
                        min={p.id === 'business' ? -1 : 1}
                        onChange={(v) => {
                          if (p.id === 'business') patchPlan(i, { maxProducts: -1 })
                          else if (p.id === 'free') patchPlan(i, { maxProducts: Math.min(10, Math.max(1, v || 10)) })
                          else if (p.id === 'pro') patchPlan(i, { maxProducts: Math.min(500, Math.max(1, v || 500)) })
                          else patchPlan(i, { maxProducts: v })
                        }}
                      />
                    </Field>
                    <Field label="الوصف"><input className="input" value={p.description} onChange={(e) => patchPlan(i, { description: e.target.value })} /></Field>
                    {([['aiSales', 'الذكاء الاصطناعي للمبيعات'], ['fullReports', 'كل التقارير'], ['suppliers', 'الموردون'], ['employees', 'الموظفون'], ['advancedInvoices', 'فواتير متقدمة'], ['backup', 'نسخ احتياطي']] as const).map(([k, l]) => {
                      const lockedFree = k === 'aiSales' && p.id === 'free'
                      return (
                        <label key={k} className={`flex items-center gap-2 text-sm ${lockedFree ? 'opacity-50' : ''}`}>
                          <input
                            type="checkbox"
                            disabled={lockedFree}
                            checked={lockedFree ? false : Boolean(p.features[k])}
                            onChange={(e) => patchPlan(i, { features: { ...p.features, [k]: e.target.checked } })}
                          />
                          <span>{l}</span>
                        </label>
                      )
                    })}
                  </div>
                )
              })}
            </div>
            <div className="flex gap-2">
              <button className="btn-brand" onClick={savePlans}>حفظ الباقات</button>
              <button className="btn-ghost" onClick={() => setPlanDraft(DEFAULT_PLANS.map((p) => ({ ...p, features: { ...p.features } })))}>استرجاع الافتراضي</button>
            </div>
          </div>
        )}

        {tab === 'complaints' && (complaints.length === 0 ? <div className="card"><Empty text="لا توجد شكاوى" /></div> : (
          <div className="space-y-3">
            {[...complaints].sort((a, b) => b.createdAt - a.createdAt).map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center justify-between"><b>{c.subject}</b><Badge tone={c.status === 'open' ? 'amber' : 'green'}>{c.status === 'open' ? 'مفتوحة' : 'مغلقة'}</Badge></div>
                <p className="mt-1 text-sm text-slate-700">{c.message}</p>
                <div className="mt-1 text-xs text-slate-500">{c.storeName} · {formatDateTime(c.createdAt)}</div>
                {c.reply && <div className="mt-2 rounded-lg bg-slate-50 p-2 text-sm">الرد: {c.reply}</div>}
                {c.status === 'open' && <button className="btn-ghost mt-2 !py-1.5" onClick={() => { setReplyComp(c); setReplyText('') }}>إغلاق / رد</button>}
              </div>
            ))}
          </div>
        ))}

        {tab === 'settings' && (
          <div className="card max-w-3xl space-y-5 p-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-navy-900">أرقام ووسائل الدفع للاشتراك</h3>
                  <p className="text-xs text-slate-500">يمكنك تعديل الأرقام الحالية، إضافة وسائل دفع جديدة، أو إيقاف/حذف أي رقم.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-ghost !px-3 !py-1.5 text-xs"
                    onClick={() => setMethodsDraft(DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m })))}
                  >
                    <RotateCcw size={14} /> استرجاع الافتراضي
                  </button>
                  <button
                    type="button"
                    disabled={methodsDraft.length >= MAX_PAYMENT_METHODS}
                    className="btn-brand !px-3 !py-1.5 text-xs disabled:opacity-50"
                    onClick={() => {
                      if (methodsDraft.length >= MAX_PAYMENT_METHODS) {
                        toast(`الحد الأقصى لوسائل الدفع هو ${MAX_PAYMENT_METHODS}`, false)
                        return
                      }
                      setMethodsDraft((prev) => [
                        ...prev,
                        {
                          id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          provider: '',
                          number: '',
                          accountName: '',
                          note: '',
                          active: true,
                        },
                      ])
                    }}
                  >
                    <Plus size={14} /> إضافة رقم دفع
                  </button>
                </div>
              </div>

              {methodsDraft.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  لا توجد أرقام دفع مضافة حالياً. اضغط «إضافة رقم دفع» لإضافة رقم جديد.
                </div>
              ) : (
                <div className="space-y-3">
                  {methodsDraft.map((m, idx) => (
                    <div key={m.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={`وسيلة الدفع #${idx + 1} *`}>
                          <input
                            className="input bg-white"
                            placeholder="مثال: بنكيلي (Bankily) أو مصرفي أو السداد"
                            value={m.provider}
                            onChange={(e) =>
                              setMethodsDraft((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, provider: e.target.value } : x)),
                              )
                            }
                          />
                        </Field>
                        <Field label="رقم الحساب / الهاتف *">
                          <input
                            dir="ltr"
                            inputMode="tel"
                            className="input bg-white text-start font-bold"
                            placeholder="مثال: 20938177"
                            value={m.number}
                            onChange={(e) =>
                              setMethodsDraft((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, number: e.target.value } : x)),
                              )
                            }
                          />
                        </Field>
                        <Field label="اسم المستفيد (اختياري)">
                          <input
                            className="input bg-white"
                            placeholder="مثال: محمد صالح"
                            value={m.accountName ?? ''}
                            onChange={(e) =>
                              setMethodsDraft((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, accountName: e.target.value } : x)),
                              )
                            }
                          />
                        </Field>
                        <Field label="ملاحظة قصيرة (اختياري)">
                          <input
                            className="input bg-white"
                            placeholder="مثال: متاح 24 ساعة"
                            value={m.note ?? ''}
                            onChange={(e) =>
                              setMethodsDraft((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, note: e.target.value } : x)),
                              )
                            }
                          />
                        </Field>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-navy-900">
                          <input
                            type="checkbox"
                            checked={m.active}
                            onChange={(e) =>
                              setMethodsDraft((prev) =>
                                prev.map((x) => (x.id === m.id ? { ...x, active: e.target.checked } : x)),
                              )
                            }
                          />
                          <span>مفعّل ويظهر للمشتركين</span>
                        </label>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          onClick={() => setMethodsDraft((prev) => prev.filter((x) => x.id !== m.id))}
                        >
                          <Trash2 size={14} /> حذف الرقم
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Field label="تعليمات الدفع الإضافية (تظهر للمشترك أسفل أرقام الدفع)">
              <textarea
                className="input"
                rows={3}
                placeholder="بعد إرسال المبلغ اكتب رقمك الذي حوّلت منه في خانة الرمز، وسيتم التحقق من وصول المبلغ ثم الموافقة."
                value={settings.paymentInfo ?? ''}
                onChange={(e) => setSettings({ ...settings, paymentInfo: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="هاتف الدعم"><input dir="ltr" className="input text-start" value={settings.supportPhone ?? ''} onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })} /></Field>
              <Field label="بريد الدعم"><input dir="ltr" className="input text-start" value={settings.supportEmail ?? ''} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} /></Field>
            </div>
            <button
              className="btn-brand"
              onClick={() => {
                const incomplete = methodsDraft.some(
                  (m) => (m.provider.trim() && !m.number.trim()) || (!m.provider.trim() && m.number.trim()),
                )
                if (incomplete) {
                  toast('يرجى إدخال اسم وسيلة الدفع ورقم الحساب معاً أو حذف السطر غير المكتمل', false)
                  return
                }
                const cleanMethods = sanitizePaymentMethods(methodsDraft)
                const payload: PlatformSettings = {
                  paymentMethods: cleanMethods,
                  paymentInfo: (settings.paymentInfo ?? '').slice(0, 4000),
                  supportPhone: (settings.supportPhone ?? '').slice(0, 40),
                  supportEmail: (settings.supportEmail ?? '').slice(0, 180),
                }
                setDoc(doc(db, 'settings', 'platform'), payload)
                  .then(() => {
                    setMethodsDraft(cleanMethods)
                    toast('تم حفظ الإعدادات وأرقام الدفع')
                  })
                  .catch((ex) => err(ex, 'settings/platform'))
              }}
            >
              حفظ الإعدادات
            </button>
          </div>
        )}

        {tab === 'activity' && (() => {
          const ev = [
            ...stores.map((s) => ({ at: s.createdAt, t: `متجر جديد: ${s.name}` })),
            ...users.map((u) => ({ at: u.createdAt, t: `مستخدم جديد: ${u.name}` })),
            ...reqs.map((r) => ({ at: r.createdAt, t: `طلب اشتراك ${r.planName} من ${r.storeName}` })),
            ...complaints.map((c) => ({ at: c.createdAt, t: `شكوى من ${c.storeName}: ${c.subject}` })),
          ].sort((a, b) => b.at - a.at).slice(0, 60)
          return <div className="card divide-y divide-slate-100">{ev.length === 0 ? <Empty /> : ev.map((e, i) => <div key={i} className="p-3 text-sm">{e.t}<div className="text-xs text-slate-400">{formatDateTime(e.at)}</div></div>)}</div>
        })()}
      </main>

      {rejectReq && (
        <Modal title={`رفض طلب ${rejectReq.storeName}`} onClose={() => setRejectReq(null)}>
          <form onSubmit={(e) => { e.preventDefault(); const target = rejectReq; setRejectReq(null); decide(target, false, rejectNote.trim()) }} className="space-y-4">
            <Field label="سبب الرفض (اختياري)"><input className="input" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setRejectReq(null)}>إلغاء</button><button className="btn bg-rose-600 text-white hover:bg-rose-700">تأكيد الرفض</button></div>
          </form>
        </Modal>
      )}

      {replyComp && (
        <Modal title={`إغلاق / الرد على: ${replyComp.subject}`} onClose={() => setReplyComp(null)}>
          <form onSubmit={(e) => {
            e.preventDefault()
            const target = replyComp
            const reply = replyText.trim()
            setReplyComp(null)
            updateDoc(doc(db, 'complaints', target.id), { status: 'closed', ...(reply ? { reply } : {}) }).then(() => toast('تم إغلاق الشكوى')).catch((ex) => err(ex, `complaints/${target.id}`))
          }} className="space-y-4">
            <Field label="الرد (اختياري)"><textarea className="input" rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setReplyComp(null)}>إلغاء</button><button className="btn-brand">إغلاق الشكوى</button></div>
          </form>
        </Modal>
      )}
      {confirmDisableStore && (
        <Confirm
          text={`متجر «${confirmDisableStore.name}» هو متجرك الشخصي. هل أنت متأكد من تعطيله؟`}
          onYes={() => {
            const target = confirmDisableStore
            setConfirmDisableStore(null)
            updateDoc(doc(db, 'stores', target.id), { status: 'disabled' })
              .then(() => toast('تم التحديث'))
              .catch((ex) => err(ex, `stores/${target.id}`))
          }}
          onNo={() => setConfirmDisableStore(null)}
        />
      )}
    </div>
  )
}
