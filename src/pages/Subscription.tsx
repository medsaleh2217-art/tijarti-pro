import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { Calendar, Check, Copy, Crown, Smartphone } from 'lucide-react'
import { auth, db } from '../lib/firebase'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { getStoreExpiry, useAuth } from '../lib/auth'
import { calcSubscriptionPeriod, getRequestPeriod, isRequestExpired, resolvePaymentMethods } from '../lib/subscription'
import { formatDate, formatMoney } from '../lib/format'
import { formatProductLimit } from '../lib/perms'
import type { PaymentMethodAccount, PlatformSettings, Plan, SubRequest, WithId } from '../lib/types'
import { Badge, Field, Modal, PageHead, useToast } from '../components/ui'

export default function Subscription() {
  const { store, user, member, plan, plans } = useAuth()
  const toast = useToast()
  const [reqs, setReqs] = useState<WithId<SubRequest>[]>([])
  const [info, setInfo] = useState<PlatformSettings>({})
  const [ask, setAsk] = useState<Plan | null>(null)
  const [months, setMonths] = useState(1)
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !auth?.currentUser) return
    const a = onSnapshot(
      query(collection(db, 'subRequests'), where('uid', '==', user.uid)),
      (s) => setReqs(s.docs.map((d) => ({ ...(d.data() as SubRequest), id: d.id })).sort((x, y) => y.createdAt - x.createdAt)),
      (err) => {
        if (!auth?.currentUser) return
        try { handleFirestoreError(err, OperationType.LIST, 'subRequests') } catch { /* logged */ }
      },
    )
    const b = onSnapshot(
      doc(db, 'settings', 'platform'),
      (s) => setInfo((s.data() as PlatformSettings) ?? {}),
      (err) => {
        if (!auth?.currentUser) return
        try { handleFirestoreError(err, OperationType.GET, 'settings/platform') } catch { /* logged */ }
      },
    )
    return () => { a(); b() }
  }, [user])

  if (!store || !user) return null
  const cur = store.currency
  const pending = reqs.find((r) => r.status === 'pending')
  const expiresAt = getStoreExpiry(store)
  const startsAt = store.planStartsAt ?? null
  const previewPeriod = ask ? calcSubscriptionPeriod(store, ask.id, months) : null
  const activePaymentMethods = resolvePaymentMethods(info).filter((m) => m.active)

  async function copyPaymentNumber(method: PaymentMethodAccount) {
    try {
      await navigator.clipboard.writeText(method.number)
      setCopiedId(method.id)
      toast(`تم نسخ رقم ${method.provider}: ${method.number}`)
      window.setTimeout(() => setCopiedId((prev) => (prev === method.id ? null : prev)), 2000)
    } catch {
      toast(`رقم ${method.provider}: ${method.number}`)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ask || !store || !user) return
    const cleanRef = reference.trim()
    if (!cleanRef) return toast('أدخل رقمك الذي أرسلت منه المبلغ في خانة الرمز', false)
    setBusy(true)
    try {
      const now = Date.now()
      const period = calcSubscriptionPeriod(store, ask.id, months, now)
      await addDoc(collection(db, 'subRequests'), {
        uid: user.uid, storeId: store.id, storeName: store.name, ownerName: member?.name ?? '', planId: ask.id, planName: ask.name,
        months, amount: ask.price * months, reference: cleanRef, ...(note.trim() ? { note: note.trim() } : {}),
        startsAt: period.startsAt, expiresAt: period.expiresAt, status: 'pending', createdAt: now,
      } satisfies SubRequest)
      toast('تم إرسال الطلب. ستتم مراجعة وصول المبلغ ثم الموافقة وتفعيل الباقة.')
      setAsk(null); setReference(''); setNote('')
    } catch (err) {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(err, OperationType.CREATE, 'subRequests') } catch { /* logged */ }
      }
      toast((err as Error).message, false)
    } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead
        title="الاشتراك والباقات"
        sub={`باقتك الحالية: ${plan.name}${plan.id !== 'free' && expiresAt ? `${startsAt ? ` · البداية ${formatDate(startsAt)}` : ''} — الانتهاء ${formatDate(expiresAt)}` : ''}`}
      />

      {/* تنويه طرق الاشتراك وأرقام الدفع المعتمدة */}
      <div className="mb-5 space-y-3 rounded-xl border border-navy-200 bg-navy-50/80 p-4 text-sm text-navy-900">
        <div className="flex items-start gap-3">
          <Smartphone size={20} className="mt-0.5 shrink-0 text-brand-600" />
          <div className="space-y-1">
            <div className="font-extrabold">طريقة الاشتراك وأرقام الدفع المعتمدة</div>
            <p className="text-xs leading-relaxed text-slate-700">
              أرسل قيمة الباقة إلى أحد الأرقام المعتمدة أدناه، ثم عند إرسال الطلب اكتب <b>رقمك الذي حوّلت منه في خانة الرمز</b>. يتم التحقق من وصول المبلغ أولاً ثم الموافقة وتفعيل اشتراكك.
            </p>
          </div>
        </div>

        {activePaymentMethods.length > 0 ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {activePaymentMethods.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-navy-200/80 bg-white px-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-navy-900">{m.provider}</div>
                  {m.accountName && <div className="truncate text-[11px] text-slate-500">{m.accountName}</div>}
                  {m.note && <div className="truncate text-[11px] text-slate-500">{m.note}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => void copyPaymentNumber(m)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50/70 px-2.5 py-1.5 text-xs font-extrabold text-navy-900 hover:border-brand-500 hover:bg-brand-50"
                >
                  {copiedId === m.id ? <Check size={14} className="text-brand-600" /> : <Copy size={14} />}
                  <span dir="ltr">{copiedId === m.id ? 'تم النسخ' : m.number}</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
            لا توجد أرقام دفع مفعّلة حالياً، يرجى مراجعة تعليمات الدفع أو التواصل مع الدعم.
          </div>
        )}

        {info.paymentInfo && (
          <p className="whitespace-pre-line border-t border-navy-200/60 pt-2 text-xs text-slate-600">{info.paymentInfo}</p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const current = p.id === plan.id
          const feats = [
            formatProductLimit(p.maxProducts),
            'المبيعات والزبائن والديون', 'تقارير أساسية',
            ...(p.features.aiSales ? ['المساعد الذكي للمبيعات (AI)'] : []),
            ...(p.features.fullReports ? ['جميع التقارير + PDF/Excel'] : []),
            ...(p.features.suppliers ? ['إدارة الموردين'] : []),
            ...(p.features.employees ? ['إدارة الموظفين والصلاحيات'] : []),
            ...(p.features.advancedInvoices ? ['فواتير متقدمة'] : []),
            ...(p.features.backup ? ['نسخ احتياطي واستعادة'] : []),
          ]
          return (
            <div key={p.id} className={`card flex flex-col p-5 ${current ? 'ring-2 ring-brand-500' : ''}`}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-extrabold text-navy-900">{p.name}</h3>{current && <Badge tone="green">باقتك</Badge>}</div>
              <div className="my-2 text-2xl font-extrabold text-navy-900">{p.price === 0 ? 'مجانية' : <>{formatMoney(p.price, cur)}<span className="text-sm font-normal text-slate-500"> / شهر</span></>}</div>
              <p className="mb-3 text-sm text-slate-500">{p.description}</p>
              <ul className="mb-4 flex-1 space-y-1.5 text-sm">{feats.map((x) => <li key={x} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-brand-500" />{x}</li>)}</ul>
              {p.price > 0 && !current && <button className="btn-brand" disabled={!!pending} onClick={() => { setAsk(p); setMonths(1) }}><Crown size={16} /> طلب الاشتراك</button>}
            </div>
          )
        })}
      </div>
      {pending && <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">لديك طلب قيد المراجعة ({pending.planName} · الرمز: <span dir="ltr">{pending.reference}</span>). سيتم التحقق من وصول المبلغ ثم الموافقة وتفعيل الباقة.</div>}

      {reqs.length > 0 && (
        <div className="card mt-6 divide-y divide-slate-100">
          <div className="p-4 font-extrabold text-navy-900">طلباتي</div>
          {reqs.map((r) => {
            const period = getRequestPeriod(r)
            const expired = isRequestExpired(r)
            return (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div>
                  <b>{r.planName}</b> · {r.months} شهر · {formatMoney(r.amount, cur)}
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1"><Calendar size={13} className="text-brand-600" /> البداية: <b>{formatDate(period.startsAt)}</b></span>
                    <span>· الانتهاء: <b>{formatDate(period.expiresAt)}</b></span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">الرمز (رقم المرسل): <span dir="ltr">{r.reference}</span> · تاريخ الطلب: {formatDate(r.createdAt)}</div>
                  {r.adminNote && <div className="text-xs text-slate-600">ملاحظة الإدارة: {r.adminNote}</div>}
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</Badge>
                  {expired && <Badge tone="red">منتهي</Badge>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {ask && previewPeriod && (
        <Modal title={`طلب الاشتراك في باقة ${ask.name}`} onClose={() => setAsk(null)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="المدة"><select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} شهر</option>)}</select></Field>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-sm">
              <div>المبلغ المطلوب: <b className="text-navy-900">{formatMoney(ask.price * months, cur)}</b></div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                <span>تاريخ البداية: <b className="text-navy-900">{formatDate(previewPeriod.startsAt)}</b></span>
                <span>تاريخ الانتهاء: <b className="text-brand-700">{formatDate(previewPeriod.expiresAt)}</b></span>
              </div>
              <div className="text-[11px] text-slate-500">تنتهي الباقة وتعود تلقائياً إلى المجانية عند الوصول إلى تاريخ الانتهاء.</div>
            </div>
            <div className="space-y-2 rounded-xl border border-navy-200 bg-navy-50 p-3.5 text-sm text-navy-900">
              <b>أرقام الدفع المعتمدة:</b>
              {activePaymentMethods.length > 0 ? (
                <div className="space-y-2">
                  {activePaymentMethods.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                      <div className="text-xs">
                        <b className="text-navy-900">{m.provider}</b>
                        {m.accountName && <span className="ms-1.5 text-slate-500">({m.accountName})</span>}
                        {m.note && <div className="text-[11px] text-slate-500">{m.note}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyPaymentNumber(m)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50 px-2.5 py-1 text-xs font-extrabold text-navy-900 hover:border-brand-500"
                      >
                        {copiedId === m.id ? <Check size={13} className="text-brand-600" /> : <Copy size={13} />}
                        <span dir="ltr">{copiedId === m.id ? 'تم النسخ' : m.number}</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-amber-800">لا توجد أرقام مفعّلة حالياً، يرجى مراجعة التعليمات أدناه.</div>
              )}
              <p className="text-xs leading-relaxed text-navy-800">
                حوّل المبلغ إلى أحد الأرقام أعلاه، ثم اكتب <b>رقمك الذي أرسلت منه المبلغ</b> في خانة الرمز أدناه.
              </p>
              {info.paymentInfo && (
                <div className="whitespace-pre-line border-t border-navy-200/70 pt-2 text-xs text-slate-700">{info.paymentInfo}</div>
              )}
            </div>
            <Field label="الرمز (اكتب رقمك الذي أرسلت منه المبلغ) *">
              <input
                dir="ltr"
                inputMode="tel"
                className="input text-start"
                required
                placeholder="مثال: 22XXXXXX"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </Field>
            <Field label="ملاحظة (اختياري)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <p className="text-xs text-slate-500">يتم التحقق من وصول المبلغ أولاً من الإدارة، ثم الموافقة وتفعيل الباقة.</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setAsk(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>إرسال الطلب</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}

