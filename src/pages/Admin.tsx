import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { Database, ExternalLink, Globe, LogOut, Pencil, Plus, RotateCcw, Store, Trash2 } from 'lucide-react'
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
import { CURRENCIES, DEFAULT_PLANS, parsePlanDoc } from '../lib/perms'
import { DEFAULT_SITE_CONFIG, sanitizeSiteConfig } from '../lib/siteConfig'
import { isValidFirestoreSegment } from '../lib/firestoreConsole'
import { formatDisplayEmail } from '../lib/employeeId'
import { formatDate, formatDateTime, formatMoney } from '../lib/format'
import type {
  Complaint,
  PaymentMethodAccount,
  PlatformSettings,
  Plan,
  SiteConfig,
  StoreDoc,
  SubRequest,
  UserProfile,
  WithId,
} from '../lib/types'
import FirestoreConsole from '../components/FirestoreConsole'
import { Logo } from '../components/Layout'
import { BackButton, Badge, Confirm, Empty, Field, Modal, NumInput, Spinner, Stat, Table, Tabs, useToast } from '../components/ui'

type Tab =
  | 'overview'
  | 'requests'
  | 'stores'
  | 'users'
  | 'plans'
  | 'site'
  | 'complaints'
  | 'settings'
  | 'console'
  | 'activity'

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
        try {
          handleFirestoreError(e, OperationType.LIST, name)
        } catch {
          /* logged */
        }
      },
    )
  }, [name, on])
  return d
}

function toDateInputValue(ts: number | null | undefined): string {
  if (!ts) return ''
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function Admin() {
  const { user, loading, isAdmin, logout, plans, siteConfig } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('overview')
  const [consolePath, setConsolePath] = useState<string | null>(null)

  const stores = useAll<StoreDoc>('stores', isAdmin)
  const users = useAll<UserProfile>('users', isAdmin)
  const reqs = useAll<SubRequest>('subRequests', isAdmin)
  const complaints = useAll<Complaint>('complaints', isAdmin)

  const [settings, setSettings] = useState<PlatformSettings>({})
  const [methodsDraft, setMethodsDraft] = useState<PaymentMethodAccount[]>(() => resolvePaymentMethods())
  const [planDraft, setPlanDraft] = useState<Plan[]>([])
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(() => ({ ...DEFAULT_SITE_CONFIG }))

  const [showNewPlan, setShowNewPlan] = useState(false)
  const [newPlanId, setNewPlanId] = useState('')
  const [newPlanName, setNewPlanName] = useState('')
  const [newPlanPrice, setNewPlanPrice] = useState(0)
  const [newPlanMaxProducts, setNewPlanMaxProducts] = useState(100)
  const [newPlanDesc, setNewPlanDesc] = useState('')
  const [confirmDeletePlan, setConfirmDeletePlan] = useState<Plan | null>(null)

  const [rejectReq, setRejectReq] = useState<WithId<SubRequest> | null>(null)
  const [rejectNote, setRejectNote] = useState('')
  const [confirmDeleteReq, setConfirmDeleteReq] = useState<WithId<SubRequest> | null>(null)

  const [replyComp, setReplyComp] = useState<WithId<Complaint> | null>(null)
  const [replyText, setReplyText] = useState('')
  const [confirmDeleteComp, setConfirmDeleteComp] = useState<WithId<Complaint> | null>(null)

  const [confirmDisableStore, setConfirmDisableStore] = useState<WithId<StoreDoc> | null>(null)
  const [confirmDeleteStore, setConfirmDeleteStore] = useState<WithId<StoreDoc> | null>(null)
  const [editStore, setEditStore] = useState<{
    id: string
    name: string
    currency: string
    status: 'active' | 'disabled'
    planId: string
    expiresDate: string
  } | null>(null)

  const [editUser, setEditUser] = useState<{
    id: string
    name: string
    storeId: string
    disabled: boolean
  } | null>(null)
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<WithId<UserProfile> | null>(null)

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
          try {
            handleFirestoreError(e, OperationType.GET, 'settings/platform')
          } catch {
            /* logged */
          }
        },
      )
    }
  }, [isAdmin])

  useEffect(() => {
    setPlanDraft(plans.map((p) => ({ ...p, features: { ...p.features } })))
  }, [plans])

  useEffect(() => {
    setSiteDraft({ ...siteConfig })
  }, [siteConfig])

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/" replace />

  const approved = reqs.filter((r) => r.status === 'approved')
  const revenue = approved.reduce((a, r) => a + r.amount, 0)
  const pending = reqs.filter((r) => r.status === 'pending').sort((a, b) => a.createdAt - b.createdAt)

  const err = (e: unknown, path = 'admin') => {
    if ((e as { code?: string })?.code === 'permission-denied') {
      try {
        handleFirestoreError(e, OperationType.WRITE, path)
      } catch {
        /* logged */
      }
    }
    toast((e as Error).message, false)
  }

  function openInConsole(path: string) {
    setConsolePath(path)
    setTab('console')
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
      await b.commit()
      toast(ok ? 'تم تفعيل الباقة' : 'تم رفض الطلب')
    } catch (e) {
      err(e, ok ? `subRequests/${r.id} -> stores/${r.storeId}` : `subRequests/${r.id}`)
    }
  }

  async function savePlans() {
    if (planDraft.some((p) => !p.name.trim())) return toast('اسم الباقة مطلوب', false)
    if (planDraft.some((p) => !Number.isFinite(p.price) || p.price < 0)) return toast('سعر الباقة يجب أن يكون صفراً أو أكبر', false)
    try {
      const b = writeBatch(db)
      const parsedList = planDraft.map((p) => parsePlanDoc(p))
      parsedList.forEach((p) => {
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
      setPlanDraft(parsedList)
      toast('تم حفظ الباقات وتحديث صفحة الموقع الرئيسية فوراً')
    } catch (e) {
      err(e, 'plans')
    }
  }

  async function createNewPlan(e: FormEvent) {
    e.preventDefault()
    const cleanId = newPlanId.trim()
    if (!isValidFirestoreSegment(cleanId)) {
      return toast('معرّف الباقة يجب أن يحتوي على حروف إنجليزية وأرقام و _ و - فقط', false)
    }
    if (planDraft.some((p) => p.id === cleanId)) {
      return toast('يوجد باقة بنفس هذا المعرّف بالفعل', false)
    }
    if (!newPlanName.trim()) return toast('اسم الباقة مطلوب', false)
    try {
      const payload = parsePlanDoc({
        id: cleanId,
        name: newPlanName.trim(),
        price: Math.max(0, newPlanPrice || 0),
        maxProducts: newPlanMaxProducts < 0 ? -1 : Math.max(1, newPlanMaxProducts || 100),
        description: newPlanDesc.trim(),
        features: {
          suppliers: true,
          employees: true,
          fullReports: true,
          backup: true,
          advancedInvoices: true,
          aiSales: true,
        },
      })
      await setDoc(doc(db, 'plans', cleanId), {
        name: payload.name,
        price: payload.price,
        maxProducts: payload.maxProducts,
        description: payload.description,
        features: payload.features,
      })
      setShowNewPlan(false)
      setNewPlanId('')
      setNewPlanName('')
      setNewPlanPrice(0)
      setNewPlanMaxProducts(100)
      setNewPlanDesc('')
      toast('تم إنشاء الباقة الجديدة')
    } catch (ex) {
      err(ex, `plans/${cleanId}`)
    }
  }

  async function deletePlanDoc(target: Plan) {
    try {
      await deleteDoc(doc(db, 'plans', target.id))
      setConfirmDeletePlan(null)
      toast(`تم حذف الباقة ${target.name}`)
    } catch (ex) {
      err(ex, `plans/${target.id}`)
    }
  }

  async function saveSiteConfig() {
    try {
      const clean = sanitizeSiteConfig(siteDraft)
      await setDoc(doc(db, 'settings', 'site'), clean)
      setSiteDraft(clean)
      toast('تم حفظ محتوى وإعدادات الموقع وتطبيقها مباشرة')
    } catch (ex) {
      err(ex, 'settings/site')
    }
  }

  async function saveEditedStore(e: FormEvent) {
    e.preventDefault()
    if (!editStore) return
    if (!editStore.name.trim()) return toast('اسم المتجر مطلوب', false)
    try {
      let nextExpires: number | null = null
      if (editStore.planId !== 'free' && editStore.expiresDate.trim()) {
        const parsedTs = new Date(`${editStore.expiresDate.trim()}T23:59:59`).getTime()
        if (!Number.isFinite(parsedTs)) return toast('تاريخ الانتهاء غير صالح', false)
        nextExpires = parsedTs
      }
      await updateDoc(doc(db, 'stores', editStore.id), {
        name: editStore.name.trim().slice(0, 120),
        currency: editStore.currency,
        status: editStore.status,
        planId: editStore.planId,
        planExpiresAt: nextExpires,
        planExpires: nextExpires,
        ...(editStore.planId === 'free' ? { planStartsAt: null } : {}),
      })
      setEditStore(null)
      toast('تم تحديث بيانات المتجر')
    } catch (ex) {
      err(ex, `stores/${editStore.id}`)
    }
  }

  async function saveEditedUser(e: FormEvent) {
    e.preventDefault()
    if (!editUser) return
    if (!editUser.name.trim()) return toast('اسم المستخدم مطلوب', false)
    try {
      await updateDoc(doc(db, 'users', editUser.id), {
        name: editUser.name.trim().slice(0, 120),
        storeId: editUser.storeId.trim(),
        disabled: editUser.disabled,
      })
      setEditUser(null)
      toast('تم تحديث بيانات المستخدم')
    } catch (ex) {
      err(ex, `users/${editUser.id}`)
    }
  }

  const patchPlan = (i: number, p: Partial<Plan>) => setPlanDraft((d) => d.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const tabs: [Tab, string][] = [
    ['overview', 'نظرة عامة'],
    ['requests', `الطلبات${pending.length ? ` (${pending.length})` : ''}`],
    ['stores', 'المتاجر'],
    ['users', 'المستخدمون'],
    ['plans', 'الباقات'],
    ['site', 'إدارة الموقع'],
    ['complaints', 'الشكاوى'],
    ['settings', 'الإعدادات'],
    ['console', 'Firebase Console'],
    ['activity', 'النشاط'],
  ]

  return (
    <div className="min-h-full">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-navy-900 px-4 py-3 text-white lg:px-8">
        <div className="flex items-center gap-4">
          <Logo light />
          <Badge tone="green">مالك المنصة — صلاحية كاملة</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BackButton fallbackTo="/" showAlways className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20" />
          <button
            type="button"
            onClick={() => setTab('console')}
            className="btn-ghost !border-white/20 !bg-white/10 !py-1.5 !text-white hover:!bg-white/20"
          >
            <Database size={16} /> Firebase Console
          </button>
          <Link to="/" className="btn-ghost !py-1.5">
            <Store size={16} /> الرئيسية / متجري
          </Link>
          <button className="btn-ghost !py-1.5" onClick={logout}>
            <LogOut size={16} /> خروج
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 p-4 lg:p-8">
        <div className="overflow-x-auto">
          <Tabs value={tab} onChange={setTab} items={tabs} />
        </div>

        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="إجمالي المستخدمين" value={String(users.length)} />
              <Stat label="المتاجر المسجلة" value={String(stores.length)} />
              <Stat label="المتاجر النشطة" value={String(stores.filter((s) => s.status === 'active').length)} tone="green" />
              <Stat
                label="اشتراكات مدفوعة سارية"
                value={String(stores.filter((s) => s.planId !== 'free' && !isStorePlanExpired(s, now) && (getStoreExpiry(s) ?? 0) > now).length)}
              />
              <Stat label="الإيرادات (طلبات مقبولة)" value={formatMoney(revenue, 'MRU')} tone="green" />
              <Stat label="طلبات قيد المراجعة" value={String(pending.length)} tone="amber" />
              <Stat label="شكاوى مفتوحة" value={String(complaints.filter((c) => c.status === 'open').length)} tone="red" />
              <Stat label="متاجر معطلة" value={String(stores.filter((s) => s.status === 'disabled').length)} />
            </div>

            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="text-sm font-extrabold text-navy-900">اختصارات التحكم الشامل للمالك</div>
                <p className="text-xs text-slate-500">
                  تحكم مباشر في باقات الصفحة الرئيسية، ونصوص الموقع ووضع الصيانة، أو افتح متصفح Firestore الكامل.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab('plans')} className="btn-ghost !py-2 text-xs">
                  تعديل الباقات والأسعار
                </button>
                <button type="button" onClick={() => setTab('site')} className="btn-ghost !py-2 text-xs">
                  <Globe size={14} /> إدارة محتوى الموقع
                </button>
                <button type="button" onClick={() => setTab('console')} className="btn-brand !py-2 text-xs">
                  <Database size={14} /> فتح Firebase Console
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'requests' &&
          (reqs.length === 0 ? (
            <div className="card">
              <Empty text="لا توجد طلبات" />
            </div>
          ) : (
            <Table head={['المتجر', 'الباقة', 'تاريخ البداية', 'تاريخ الانتهاء', 'المبلغ', 'الرمز (رقم المرسل)', 'الحالة', '']}>
              {[...reqs]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((r) => {
                  const period = getRequestPeriod(r)
                  const expired = isRequestExpired(r, now)
                  const officialPlan = plans.find((p) => p.id === r.planId)
                  const expectedAmount = officialPlan ? officialPlan.price * r.months : null
                  const planMismatch =
                    !officialPlan ||
                    officialPlan.id === 'free' ||
                    r.planName !== officialPlan.name ||
                    (expectedAmount !== null && r.amount < expectedAmount)
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-bold">
                        {r.storeName}
                        <div className="text-xs font-normal text-slate-500">{r.ownerName}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          {officialPlan ? officialPlan.name : r.planId} · {r.months} شهر
                        </div>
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
                      <td className="px-4 py-3 font-bold text-navy-900">
                        <span dir="ltr">{r.reference}</span>
                        {r.note && <div className="text-xs font-normal text-slate-500">{r.note}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>
                            {r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}
                          </Badge>
                          {expired && <Badge tone="red">منتهي</Badge>}
                          {planMismatch && <Badge tone="red">تنبيه: تحقق من الباقة والمبلغ</Badge>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-end">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {r.status === 'pending' && (
                            <>
                              <button className="btn-brand !px-3 !py-1.5" onClick={() => decide(r, true)}>
                                تحقق وفعّل
                              </button>
                              <button
                                className="btn-ghost !px-3 !py-1.5"
                                onClick={() => {
                                  setRejectReq(r)
                                  setRejectNote('')
                                }}
                              >
                                رفض
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            title="فتح في Firebase Console"
                            className="btn-ghost !px-2.5 !py-1.5"
                            onClick={() => openInConsole(`subRequests/${r.id}`)}
                          >
                            <Database size={14} />
                          </button>
                          <button
                            type="button"
                            title="حذف الطلب"
                            className="btn-ghost !px-2.5 !py-1.5 !text-rose-600 hover:!bg-rose-50"
                            onClick={() => setConfirmDeleteReq(r)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
            </Table>
          ))}

        {tab === 'stores' &&
          (stores.length === 0 ? (
            <div className="card">
              <Empty text="لا توجد متاجر مسجلة" />
            </div>
          ) : (
            <Table head={['المتجر', 'الباقة', 'تاريخ البداية', 'تاريخ الانتهاء', 'الحالة', '']}>
              {[...stores]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((s) => {
                  const exp = getStoreExpiry(s)
                  const expired = isStorePlanExpired(s, now)
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-bold">
                        {s.name}
                        <div className="text-xs font-normal text-slate-500">
                          {formatDate(s.createdAt)} · <span className="font-mono">{s.id}</span>
                        </div>
                      </td>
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
                            updateDoc(doc(db, 'stores', s.id), {
                              planId: e.target.value,
                              planStartsAt: nextStarts,
                              planExpiresAt: nextExp,
                              planExpires: nextExp,
                            })
                              .then(() => toast('تم تحديث الباقة'))
                              .catch((ex) => err(ex, `stores/${s.id}`))
                          }}
                        >
                          {plans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        {expired && <div className="mt-1 text-xs font-semibold text-amber-700">اشتراك منتهي (عاد للمجانية)</div>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{s.planStartsAt ? formatDate(s.planStartsAt) : '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{exp ? formatDate(exp) : '—'}</td>
                      <td className="px-4 py-3">
                        {s.status === 'active' ? <Badge tone="green">نشط</Badge> : <Badge tone="red">معطل</Badge>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-end">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn-ghost !px-2.5 !py-1.5"
                            onClick={() =>
                              setEditStore({
                                id: s.id,
                                name: s.name,
                                currency: s.currency || 'MRU',
                                status: s.status === 'disabled' ? 'disabled' : 'active',
                                planId: s.planId || 'free',
                                expiresDate: toDateInputValue(exp),
                              })
                            }
                          >
                            <Pencil size={14} /> تعديل
                          </button>
                          <button
                            type="button"
                            className="btn-ghost !px-2.5 !py-1.5"
                            onClick={() => openInConsole(`stores/${s.id}`)}
                          >
                            <Database size={14} /> Console
                          </button>
                          <button
                            className="btn-ghost !px-2.5 !py-1.5"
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
                          <button
                            type="button"
                            title="حذف مستند المتجر"
                            className="btn-ghost !px-2.5 !py-1.5 !text-rose-600 hover:!bg-rose-50"
                            onClick={() => setConfirmDeleteStore(s)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
            </Table>
          ))}

        {tab === 'users' &&
          (users.length === 0 ? (
            <div className="card">
              <Empty text="لا يوجد مستخدمون" />
            </div>
          ) : (
            <Table head={['الاسم', 'الحساب', 'المتجر', 'الحالة', '']}>
              {[...users]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-bold">
                      {u.name}
                      <div className="font-mono text-[11px] font-normal text-slate-400">{u.id}</div>
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {formatDisplayEmail(u.email)}
                    </td>
                    <td className="px-4 py-3">{stores.find((s) => s.id === u.storeId)?.name ?? (u.storeId || '—')}</td>
                    <td className="px-4 py-3">
                      {u.disabled ? <Badge tone="red">معطل</Badge> : <Badge tone="green">نشط</Badge>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-end">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          className="btn-ghost !px-2.5 !py-1.5"
                          onClick={() =>
                            setEditUser({
                              id: u.id,
                              name: u.name,
                              storeId: u.storeId ?? '',
                              disabled: Boolean(u.disabled),
                            })
                          }
                        >
                          <Pencil size={14} /> تعديل
                        </button>
                        <button
                          type="button"
                          className="btn-ghost !px-2.5 !py-1.5"
                          onClick={() => openInConsole(`users/${u.id}`)}
                        >
                          <Database size={14} /> Console
                        </button>
                        {u.id === user.uid && !u.disabled ? (
                          <span className="text-xs font-semibold text-slate-400">حسابك الحالي</span>
                        ) : (
                          <>
                            <button
                              className="btn-ghost !px-2.5 !py-1.5"
                              onClick={() =>
                                updateDoc(doc(db, 'users', u.id), { disabled: !u.disabled })
                                  .then(() => toast('تم التحديث'))
                                  .catch((ex) => err(ex, `users/${u.id}`))
                              }
                            >
                              {u.disabled ? 'تفعيل' : 'تعطيل'}
                            </button>
                            <button
                              type="button"
                              title="حذف ملف المستخدم"
                              className="btn-ghost !px-2.5 !py-1.5 !text-rose-600 hover:!bg-rose-50"
                              onClick={() => setConfirmDeleteUser(u)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </Table>
          ))}

        {tab === 'plans' && (
          <div className="space-y-4">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="text-base font-extrabold text-navy-900">إدارة الباقات والأسعار (متزامنة تلقائياً مع الصفحة الرئيسية)</h2>
                <p className="text-xs text-slate-500">
                  أي تعديل على الأسعار أو الحدود أو المزايا ينعكس فوراً في صفحة الهبوط وصفحة الاشتراكات دون أي قيود.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => openInConsole('plans')}>
                  <Database size={14} /> عرض في Console
                </button>
                <button type="button" className="btn-brand !px-3 !py-1.5 text-xs" onClick={() => setShowNewPlan(true)}>
                  <Plus size={14} /> إضافة باقة جديدة
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {planDraft.map((p, i) => (
                <div key={p.id} className="card space-y-3 p-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-mono text-xs font-extrabold text-slate-500" dir="ltr">
                      id: {p.id}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="فتح في Console"
                        onClick={() => openInConsole(`plans/${p.id}`)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                      >
                        <Database size={14} />
                      </button>
                      <button
                        type="button"
                        title="حذف الباقة"
                        onClick={() => setConfirmDeletePlan(p)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <Field label="اسم الباقة">
                    <input className="input" value={p.name} onChange={(e) => patchPlan(i, { name: e.target.value })} />
                  </Field>
                  <Field label="السعر الشهري (MRU)">
                    <NumInput value={p.price} min={0} onChange={(v) => patchPlan(i, { price: v })} />
                  </Field>
                  <Field label="حد المنتجات" hint="-1 = غير محدود، أو أدخل أي رقم مثل 10 أو 500">
                    <NumInput
                      value={p.maxProducts}
                      min={-1}
                      onChange={(v) => patchPlan(i, { maxProducts: Number.isFinite(v) ? Math.trunc(v) : 0 })}
                    />
                  </Field>
                  <Field label="الوصف">
                    <input className="input" value={p.description} onChange={(e) => patchPlan(i, { description: e.target.value })} />
                  </Field>
                  {(
                    [
                      ['aiSales', 'الذكاء الاصطناعي للمبيعات'],
                      ['fullReports', 'كل التقارير'],
                      ['suppliers', 'الموردون'],
                      ['employees', 'الموظفون'],
                      ['advancedInvoices', 'فواتير متقدمة'],
                      ['backup', 'نسخ احتياطي'],
                    ] as const
                  ).map(([k, l]) => (
                    <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={Boolean(p.features[k])}
                        onChange={(e) => patchPlan(i, { features: { ...p.features, [k]: e.target.checked } })}
                      />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-brand" onClick={savePlans}>
                حفظ الباقات
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  setPlanDraft(DEFAULT_PLANS.map((p) => ({ ...p, features: { ...p.features } })))
                  toast('تم تحميل الباقات الافتراضية — اضغط «حفظ الباقات» لتطبيقها')
                }}
              >
                <RotateCcw size={15} /> استرجاع الافتراضي
              </button>
            </div>
          </div>
        )}

        {tab === 'site' && (
          <div className="card max-w-4xl space-y-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-navy-900">إدارة محتوى الصفحة الرئيسية وحالة الموقع (CMS)</h2>
                <p className="text-xs text-slate-500">
                  عدّل عناوين الصفحة الرئيسية، شريط الإعلانات العلوي، أو فعّل وضع الصيانة مباشرة بدون تعديل الكود.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/" className="btn-ghost !px-3 !py-1.5 text-xs">
                  <ExternalLink size={14} /> معاينة الرئيسية
                </Link>
                <button type="button" onClick={() => openInConsole('settings/site')} className="btn-ghost !px-3 !py-1.5 text-xs">
                  <Database size={14} /> عرض في Console
                </button>
              </div>
            </div>

            {/* Maintenance & Announcement */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-navy-900">
                  <input
                    type="checkbox"
                    checked={siteDraft.maintenanceMode}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, maintenanceMode: e.target.checked }))}
                  />
                  <span>تفعيل وضع الصيانة المؤقتة</span>
                </label>
                <p className="text-xs text-slate-500">
                  عند التفعيل تظهر رسالة الصيانة للزوار فقط، بينما يبقى حساب المالك قادراً على الدخول لمتجره ولوحة الإدارة.
                </p>
                <Field label="رسالة الصيانة للزوار">
                  <textarea
                    rows={2}
                    className="input bg-white"
                    value={siteDraft.maintenanceMessage}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, maintenanceMessage: e.target.value }))}
                  />
                </Field>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-navy-900">
                  <input
                    type="checkbox"
                    checked={siteDraft.announcementEnabled}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, announcementEnabled: e.target.checked }))}
                  />
                  <span>إظهار شريط إعلان أعلى الصفحة الرئيسية</span>
                </label>
                <Field label="نص الإعلان">
                  <input
                    className="input bg-white"
                    placeholder="مثال: عرض خاص للتجار الجدد — خصم 20% هذا الشهر"
                    value={siteDraft.announcementText}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, announcementText: e.target.value }))}
                  />
                </Field>
                <Field label="رابط الإعلان (اختياري — مثال /register أو https://...)">
                  <input
                    dir="ltr"
                    className="input bg-white text-start"
                    placeholder="/register"
                    value={siteDraft.announcementLink}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, announcementLink: e.target.value }))}
                  />
                </Field>
              </div>
            </div>

            {/* Hero Texts */}
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-navy-900">القسم الرئيسي (Hero)</h3>
              <Field label="السطر التمهيدي الصغير (Kicker)">
                <input
                  className="input"
                  value={siteDraft.heroKicker}
                  onChange={(e) => setSiteDraft((s) => ({ ...s, heroKicker: e.target.value }))}
                />
              </Field>
              <Field label="العنوان الرئيسي (H1)">
                <input
                  className="input"
                  value={siteDraft.heroTitle}
                  onChange={(e) => setSiteDraft((s) => ({ ...s, heroTitle: e.target.value }))}
                />
              </Field>
              <Field label="النص التوضيحي تحت العنوان">
                <textarea
                  rows={3}
                  className="input"
                  value={siteDraft.heroSubtitle}
                  onChange={(e) => setSiteDraft((s) => ({ ...s, heroSubtitle: e.target.value }))}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="نص الزر الأساسي">
                  <input
                    className="input"
                    value={siteDraft.heroPrimaryCta}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, heroPrimaryCta: e.target.value }))}
                  />
                </Field>
                <Field label="نص الزر الثانوي">
                  <input
                    className="input"
                    value={siteDraft.heroSecondaryCta}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, heroSecondaryCta: e.target.value }))}
                  />
                </Field>
              </div>
            </div>

            {/* Section Titles & Footer */}
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-navy-900">عناوين الأقسام والتذييل</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="عنوان قسم المميزات">
                  <input
                    className="input"
                    value={siteDraft.featuresTitle}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, featuresTitle: e.target.value }))}
                  />
                </Field>
                <Field label="وصف قسم المميزات">
                  <input
                    className="input"
                    value={siteDraft.featuresSubtitle}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, featuresSubtitle: e.target.value }))}
                  />
                </Field>
                <Field label="عنوان قسم الباقات">
                  <input
                    className="input"
                    value={siteDraft.plansTitle}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, plansTitle: e.target.value }))}
                  />
                </Field>
                <Field label="وصف قسم الباقات">
                  <input
                    className="input"
                    value={siteDraft.plansSubtitle}
                    onChange={(e) => setSiteDraft((s) => ({ ...s, plansSubtitle: e.target.value }))}
                  />
                </Field>
              </div>
              <Field label="النص الوصفي في التذييل (Footer)">
                <input
                  className="input"
                  value={siteDraft.footerTagline}
                  onChange={(e) => setSiteDraft((s) => ({ ...s, footerTagline: e.target.value }))}
                />
              </Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-brand" onClick={saveSiteConfig}>
                حفظ تعديلات الموقع
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setSiteDraft({ ...DEFAULT_SITE_CONFIG })
                  toast('تم تحميل النصوص الافتراضية — اضغط «حفظ تعديلات الموقع» لتطبيقها')
                }}
              >
                <RotateCcw size={15} /> استعادة النصوص الافتراضية
              </button>
            </div>
          </div>
        )}

        {tab === 'complaints' &&
          (complaints.length === 0 ? (
            <div className="card">
              <Empty text="لا توجد شكاوى" />
            </div>
          ) : (
            <div className="space-y-3">
              {[...complaints]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((c) => (
                  <div key={c.id} className="card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <b>{c.subject}</b>
                      <div className="flex items-center gap-2">
                        <Badge tone={c.status === 'open' ? 'amber' : 'green'}>
                          {c.status === 'open' ? 'مفتوحة' : 'مغلقة'}
                        </Badge>
                        <button
                          type="button"
                          title="فتح في Console"
                          onClick={() => openInConsole(`complaints/${c.id}`)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                        >
                          <Database size={14} />
                        </button>
                        <button
                          type="button"
                          title="حذف الشكوى"
                          onClick={() => setConfirmDeleteComp(c)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{c.message}</p>
                    <div className="mt-1 text-xs text-slate-500">
                      {c.storeName} · {formatDateTime(c.createdAt)}
                    </div>
                    {c.reply && <div className="mt-2 rounded-lg bg-slate-50 p-2 text-sm">الرد: {c.reply}</div>}
                    {c.status === 'open' && (
                      <button
                        className="btn-ghost mt-2 !py-1.5"
                        onClick={() => {
                          setReplyComp(c)
                          setReplyText('')
                        }}
                      >
                        إغلاق / رد
                      </button>
                    )}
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
                    onClick={() => openInConsole('settings/platform')}
                  >
                    <Database size={14} /> Console
                  </button>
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
                              setMethodsDraft((prev) => prev.map((x) => (x.id === m.id ? { ...x, provider: e.target.value } : x)))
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
                              setMethodsDraft((prev) => prev.map((x) => (x.id === m.id ? { ...x, number: e.target.value } : x)))
                            }
                          />
                        </Field>
                        <Field label="اسم المستفيد (اختياري)">
                          <input
                            className="input bg-white"
                            placeholder="مثال: محمد صالح"
                            value={m.accountName ?? ''}
                            onChange={(e) =>
                              setMethodsDraft((prev) => prev.map((x) => (x.id === m.id ? { ...x, accountName: e.target.value } : x)))
                            }
                          />
                        </Field>
                        <Field label="ملاحظة قصيرة (اختياري)">
                          <input
                            className="input bg-white"
                            placeholder="مثال: متاح 24 ساعة"
                            value={m.note ?? ''}
                            onChange={(e) =>
                              setMethodsDraft((prev) => prev.map((x) => (x.id === m.id ? { ...x, note: e.target.value } : x)))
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
                              setMethodsDraft((prev) => prev.map((x) => (x.id === m.id ? { ...x, active: e.target.checked } : x)))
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
              <Field label="هاتف الدعم">
                <input
                  dir="ltr"
                  className="input text-start"
                  value={settings.supportPhone ?? ''}
                  onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                />
              </Field>
              <Field label="بريد الدعم">
                <input
                  dir="ltr"
                  className="input text-start"
                  value={settings.supportEmail ?? ''}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                />
              </Field>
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

        {tab === 'console' && <FirestoreConsole initialPath={consolePath} />}

        {tab === 'activity' &&
          (() => {
            const ev = [
              ...stores.map((s) => ({ at: s.createdAt, t: `متجر جديد: ${s.name}` })),
              ...users.map((u) => ({ at: u.createdAt, t: `مستخدم جديد: ${u.name}` })),
              ...reqs.map((r) => ({ at: r.createdAt, t: `طلب اشتراك ${r.planName} من ${r.storeName}` })),
              ...complaints.map((c) => ({ at: c.createdAt, t: `شكوى من ${c.storeName}: ${c.subject}` })),
            ]
              .sort((a, b) => b.at - a.at)
              .slice(0, 60)
            return (
              <div className="card divide-y divide-slate-100">
                {ev.length === 0 ? (
                  <Empty />
                ) : (
                  ev.map((e, i) => (
                    <div key={i} className="p-3 text-sm">
                      {e.t}
                      <div className="text-xs text-slate-400">{formatDateTime(e.at)}</div>
                    </div>
                  ))
                )}
              </div>
            )
          })()}
      </main>

      {/* New Plan Modal */}
      {showNewPlan && (
        <Modal title="إضافة باقة اشتراك جديدة" onClose={() => setShowNewPlan(false)}>
          <form onSubmit={createNewPlan} className="space-y-4">
            <Field label="معرّف الباقة (بالإنجليزي مثل vip أو enterprise) *">
              <input
                dir="ltr"
                required
                className="input text-start font-mono"
                placeholder="enterprise"
                value={newPlanId}
                onChange={(e) => setNewPlanId(e.target.value)}
              />
            </Field>
            <Field label="اسم الباقة *">
              <input required className="input" placeholder="مثال: باقة الشركات" value={newPlanName} onChange={(e) => setNewPlanName(e.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="السعر الشهري (MRU)">
                <NumInput value={newPlanPrice} min={0} onChange={setNewPlanPrice} />
              </Field>
              <Field label="حد المنتجات (-1 = غير محدود)">
                <NumInput value={newPlanMaxProducts} min={-1} onChange={setNewPlanMaxProducts} />
              </Field>
            </div>
            <Field label="الوصف">
              <input className="input" value={newPlanDesc} onChange={(e) => setNewPlanDesc(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setShowNewPlan(false)}>
                إلغاء
              </button>
              <button type="submit" className="btn-brand">
                إنشاء الباقة
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Store Modal */}
      {editStore && (
        <Modal title={`تعديل المتجر: ${editStore.name}`} onClose={() => setEditStore(null)}>
          <form onSubmit={saveEditedStore} className="space-y-4">
            <Field label="اسم المتجر *">
              <input
                required
                className="input"
                value={editStore.name}
                onChange={(e) => setEditStore((s) => (s ? { ...s, name: e.target.value } : s))}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="العملة">
                <select
                  className="input"
                  value={editStore.currency}
                  onChange={(e) => setEditStore((s) => (s ? { ...s, currency: e.target.value } : s))}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="الحالة">
                <select
                  className="input"
                  value={editStore.status}
                  onChange={(e) => setEditStore((s) => (s ? { ...s, status: e.target.value as 'active' | 'disabled' } : s))}
                >
                  <option value="active">نشط</option>
                  <option value="disabled">معطل</option>
                </select>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الباقة">
                <select
                  className="input"
                  value={editStore.planId}
                  onChange={(e) => setEditStore((s) => (s ? { ...s, planId: e.target.value } : s))}
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="تاريخ انتهاء الاشتراك (اختياري)">
                <input
                  type="date"
                  dir="ltr"
                  className="input text-start"
                  value={editStore.expiresDate}
                  onChange={(e) => setEditStore((s) => (s ? { ...s, expiresDate: e.target.value } : s))}
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditStore(null)}>
                إلغاء
              </button>
              <button type="submit" className="btn-brand">
                حفظ التعديلات
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <Modal title={`تعديل المستخدم: ${editUser.name}`} onClose={() => setEditUser(null)}>
          <form onSubmit={saveEditedUser} className="space-y-4">
            <Field label="الاسم *">
              <input
                required
                className="input"
                value={editUser.name}
                onChange={(e) => setEditUser((u) => (u ? { ...u, name: e.target.value } : u))}
              />
            </Field>
            <Field label="معرّف المتجر المرتبط (storeId)">
              <input
                dir="ltr"
                className="input text-start font-mono text-xs"
                value={editUser.storeId}
                onChange={(e) => setEditUser((u) => (u ? { ...u, storeId: e.target.value } : u))}
              />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={editUser.disabled}
                onChange={(e) => setEditUser((u) => (u ? { ...u, disabled: e.target.checked } : u))}
              />
              <span>الحساب معطل</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditUser(null)}>
                إلغاء
              </button>
              <button type="submit" className="btn-brand">
                حفظ التعديلات
              </button>
            </div>
          </form>
        </Modal>
      )}

      {rejectReq && (
        <Modal title={`رفض طلب ${rejectReq.storeName}`} onClose={() => setRejectReq(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const target = rejectReq
              setRejectReq(null)
              decide(target, false, rejectNote.trim())
            }}
            className="space-y-4"
          >
            <Field label="سبب الرفض (اختياري)">
              <input className="input" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setRejectReq(null)}>
                إلغاء
              </button>
              <button className="btn bg-rose-600 text-white hover:bg-rose-700">تأكيد الرفض</button>
            </div>
          </form>
        </Modal>
      )}

      {replyComp && (
        <Modal title={`إغلاق / الرد على: ${replyComp.subject}`} onClose={() => setReplyComp(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const target = replyComp
              const reply = replyText.trim()
              setReplyComp(null)
              updateDoc(doc(db, 'complaints', target.id), { status: 'closed', ...(reply ? { reply } : {}) })
                .then(() => toast('تم إغلاق الشكوى'))
                .catch((ex) => err(ex, `complaints/${target.id}`))
            }}
            className="space-y-4"
          >
            <Field label="الرد (اختياري)">
              <textarea className="input" rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setReplyComp(null)}>
                إلغاء
              </button>
              <button className="btn-brand">إغلاق الشكوى</button>
            </div>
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

      {confirmDeletePlan && (
        <Confirm
          text={`هل تريد حذف الباقة «${confirmDeletePlan.name}» (${confirmDeletePlan.id})؟`}
          onYes={() => void deletePlanDoc(confirmDeletePlan)}
          onNo={() => setConfirmDeletePlan(null)}
        />
      )}

      {confirmDeleteStore && (
        <Confirm
          text={`هل تريد حذف مستند المتجر «${confirmDeleteStore.name}» نهائياً؟ يمكنك أيضاً إدارة أو حذف مجموعاته الفرعية من Firebase Console.`}
          onYes={() => {
            const target = confirmDeleteStore
            setConfirmDeleteStore(null)
            deleteDoc(doc(db, 'stores', target.id))
              .then(() => toast('تم حذف مستند المتجر'))
              .catch((ex) => err(ex, `stores/${target.id}`))
          }}
          onNo={() => setConfirmDeleteStore(null)}
        />
      )}

      {confirmDeleteUser && (
        <Confirm
          text={`هل تريد حذف ملف المستخدم «${confirmDeleteUser.name}» من قاعدة البيانات؟`}
          onYes={() => {
            const target = confirmDeleteUser
            setConfirmDeleteUser(null)
            deleteDoc(doc(db, 'users', target.id))
              .then(() => toast('تم حذف ملف المستخدم'))
              .catch((ex) => err(ex, `users/${target.id}`))
          }}
          onNo={() => setConfirmDeleteUser(null)}
        />
      )}

      {confirmDeleteReq && (
        <Confirm
          text={`هل تريد حذف طلب الاشتراك الخاص بمتجر «${confirmDeleteReq.storeName}»؟`}
          onYes={() => {
            const target = confirmDeleteReq
            setConfirmDeleteReq(null)
            deleteDoc(doc(db, 'subRequests', target.id))
              .then(() => toast('تم حذف الطلب'))
              .catch((ex) => err(ex, `subRequests/${target.id}`))
          }}
          onNo={() => setConfirmDeleteReq(null)}
        />
      )}

      {confirmDeleteComp && (
        <Confirm
          text={`هل تريد حذف الشكوى «${confirmDeleteComp.subject}»؟`}
          onYes={() => {
            const target = confirmDeleteComp
            setConfirmDeleteComp(null)
            deleteDoc(doc(db, 'complaints', target.id))
              .then(() => toast('تم حذف الشكوى'))
              .catch((ex) => err(ex, `complaints/${target.id}`))
          }}
          onNo={() => setConfirmDeleteComp(null)}
        />
      )}
    </div>
  )
}
