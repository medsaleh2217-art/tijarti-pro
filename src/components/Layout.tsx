import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { Menu, X, Bell, BellRing, Lock, LogOut, ShieldCheck, UserCircle, ArrowLeft, AlertTriangle, Crown } from 'lucide-react'
import { modules } from '../lib/modules'
import { authError, useAuth } from '../lib/auth'
import { db } from '../lib/firebase'
import { sdoc, useCol } from '../lib/db'
import { evaluateAutoAlerts } from '../lib/alerts'
import { stockAlerts } from '../lib/calc'
import { formatDateTime } from '../lib/format'
import { ROLE_LABELS } from '../lib/perms'
import type { Product, StoreDoc, StoreNotification, WithId } from '../lib/types'
import DailySubmitBar from './DailySubmitBar'
import { PWAInstallButton } from './PWAControls'
import { BackButton, Spinner, useToast } from './ui'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">ت</div>
      <div className="leading-tight">
        <div className={`text-lg font-extrabold ${light ? 'text-white' : 'text-navy-900'}`}>تجارتي برو</div>
        <div className={`text-[11px] ${light ? 'text-navy-100' : 'text-slate-500'}`}>Tijarti PRO</div>
      </div>
    </div>
  )
}

function StoreIcon({ store, light = false }: { store: WithId<StoreDoc>; light?: boolean }) {
  if (store.logo) {
    return (
      <img
        src={store.logo}
        alt={store.name}
        className={`h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 ${light ? 'border border-white/20' : 'border border-slate-200'}`}
      />
    )
  }
  return (
    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg font-extrabold text-white ${light ? 'bg-brand-500' : 'bg-navy-900'}`}>
      {store.name.trim().slice(0, 1) || 'ت'}
    </div>
  )
}

function StoreBrand({ store }: { store: WithId<StoreDoc> }) {
  return (
    <div className="flex items-center gap-3">
      <StoreIcon store={store} light />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-base font-extrabold text-white">{store.name}</div>
        <div className="text-[11px] text-navy-100">تجارتي برو · Tijarti PRO</div>
      </div>
    </div>
  )
}

function CreateStoreView() {
  const { user, createStore, logout, isAdmin } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user?.displayName ?? '')
  const [storeName, setStoreName] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !storeName.trim()) return toast('أدخل اسمك واسم المحل', false)
    setBusy(true)
    try {
      await createStore(name.trim(), storeName.trim())
      toast('تم إنشاء متجرك بنجاح')
    } catch (err) {
      toast(authError(err), false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-full place-items-center p-6">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4 p-6">
        <Logo />
        <div>
          <h1 className="text-xl font-extrabold text-navy-900">خطوة واحدة لفتح متجرك</h1>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            ستُنشأ مساحة عمل خاصة لمحلك بالباقة المجانية (يمكنك تعديل العملة والبيانات أو تحميل بيانات تجريبية فور الدخول).
          </p>
        </div>
        <div>
          <label className="label">اسمك الكامل</label>
          <input className="input" required placeholder="مثال: محمد سالم" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">اسم المحل التجاري</label>
          <input className="input" required placeholder="مثال: متجر النور للمواد الغذائية" value={storeName} onChange={(e) => setStoreName(e.target.value)} />
        </div>
        <button type="submit" disabled={busy} className="btn-brand w-full">
          {busy ? 'جارٍ الإنشاء…' : 'إنشاء المتجر والبدء'}
        </button>
        {isAdmin && (
          <Link to="/admin" className="btn-primary w-full justify-center">
            <ShieldCheck size={17} /> فتح لوحة تحكم المالك (إدارة الموقع وقاعدة البيانات)
          </Link>
        )}
        <div className="flex items-center justify-end pt-1 text-sm">
          <button type="button" className="text-slate-500 hover:text-navy-900" onClick={logout}>تسجيل الخروج</button>
        </div>
      </form>
    </div>
  )
}

function Alerts({
  notifications,
  products,
  onOpenNotification,
  onMarkAllRead,
}: {
  notifications: WithId<StoreNotification>[]
  products: WithId<Product>[]
  onOpenNotification: (n: WithId<StoreNotification>) => void
  onMarkAllRead: () => void
}) {
  const a = stockAlerts(products)
  const unreadCount = notifications.filter((item) => !item.read).length
  const stockCount = a.out.length + a.low.length + a.expiring.length
  const n = unreadCount + stockCount
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button aria-label="التنبيهات" onClick={() => setOpen(!open)} className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
        <Bell size={18} />
        {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">{n}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute end-0 z-40 mt-2 max-h-96 w-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
            {unreadCount > 0 && (
              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                <span className="font-bold text-navy-900">إشعارات جديدة ({unreadCount})</span>
                <button
                  type="button"
                  onClick={() => { onMarkAllRead(); setOpen(false) }}
                  className="font-bold text-brand-600 hover:underline"
                >
                  تحديد الكل كمقروء
                </button>
              </div>
            )}
            {notifications.length === 0 && stockCount === 0 && <p className="p-3 text-center text-sm text-slate-500">لا توجد تنبيهات 👌</p>}
            {notifications.slice(0, 10).map((item) => {
              const isSub = item.kind === 'subscription'
              const isLow = item.kind === 'low_stock'
              const unreadClass = isSub || isLow
                ? 'border-amber-300 bg-amber-50'
                : 'border-brand-500/30 bg-brand-50'
              const toneClass = isSub || isLow ? 'text-amber-700' : 'text-brand-700'
              const dotClass = isSub || isLow ? 'bg-amber-600' : 'bg-brand-600'
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onOpenNotification(item)
                  }}
                  className={`mb-1.5 block w-full rounded-xl border p-2.5 text-start transition hover:opacity-90 ${item.read ? 'border-slate-100 bg-slate-50/60' : unreadClass}`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-extrabold ${toneClass}`}>{item.greeting || 'مرحبًا'}</span>
                    {!item.read && <span className={`h-2 w-2 rounded-full ${dotClass}`} />}
                  </div>
                  <div className="text-sm font-extrabold text-navy-900">{item.message || 'التقرير جاهز'}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.detail}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</div>
                </button>
              )
            })}
            {a.out.map((p) => <Link key={p.id} to="/products?stock=alert" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-rose-600">نفد:</b> {p.name}</Link>)}
            {a.low.map((p) => <Link key={p.id} to="/products?stock=alert" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-amber-600">قارب على النفاد:</b> {p.name} ({p.qty})</Link>)}
            {a.expiring.map((p) => <Link key={p.id} to="/products" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-amber-600">صلاحية قريبة:</b> {p.name} ({p.expiry})</Link>)}
          </div>
        </>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, loading, can, firstPage, logout, store, member, profile, isAdmin, plan, blocked } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [reactivating, setReactivating] = useState(false)
  const { pathname } = useLocation()
  const dispatchedAlertsRef = useRef<Set<string>>(new Set())

  const isManagerRole = member?.role === 'owner' || member?.role === 'manager'
  const canSeeReports = Boolean(!loading && user && !blocked && store && member && can('reports'))
  const canSeeProducts = Boolean(!loading && user && !blocked && store && member && (can('products') || isManagerRole))
  const { data: rawNotifications, loading: notifsLoading } = useCol<StoreNotification>('notifications', {
    enabled: canSeeReports,
    orderField: 'createdAt',
    limitCount: 30,
  })
  const { data: products, loading: productsLoading } = useCol<Product>('products', canSeeProducts)
  const notifications = [...rawNotifications].sort((a, b) => b.createdAt - a.createdAt)
  const unreadNotifications = notifications.filter((n) => !n.read)

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) return
    link.href = store?.logo || '/favicon.svg'
    return () => { link.href = '/favicon.svg' }
  }, [store?.logo])

  useEffect(() => {
    dispatchedAlertsRef.current.clear()
  }, [store?.id])

  // توليد التنبيهات التلقائية للمدير عند وصول المخزون للحد الأدنى أو قرب/انتهاء الاشتراك
  useEffect(() => {
    if (loading || !user || blocked || !store || !member || !isManagerRole) return
    if (notifsLoading || productsLoading) return

    const existingIds = new Set(rawNotifications.map((n) => n.id))
    const pending = evaluateAutoAlerts({
      store,
      products,
      planName: plan.name,
      byUid: user.uid,
      byName: member.name || user.displayName || 'المدير',
    })

    for (const item of pending) {
      if (existingIds.has(item.id) || dispatchedAlertsRef.current.has(item.id)) continue
      dispatchedAlertsRef.current.add(item.id)
      setDoc(sdoc(store.id, 'notifications', item.id), item.data).catch(() => undefined)
    }
  }, [loading, user, blocked, store, member, isManagerRole, notifsLoading, productsLoading, products, rawNotifications, plan.name])

  function openNotification(n: WithId<StoreNotification>) {
    if (store && !n.read) {
      updateDoc(sdoc(store.id, 'notifications', n.id), { read: true }).catch(() => undefined)
    }
    if (n.targetPath) {
      navigate(n.targetPath)
    } else if (n.reportId) {
      navigate(`/reports?reportId=${encodeURIComponent(n.reportId)}`)
    } else if (n.kind === 'subscription') {
      navigate('/subscription')
    } else {
      navigate('/products?stock=alert')
    }
  }

  function dismissNotification(e: MouseEvent, n: WithId<StoreNotification>) {
    e.stopPropagation()
    if (!store) return
    updateDoc(sdoc(store.id, 'notifications', n.id), { read: true }).catch(() => undefined)
  }

  function markAllRead() {
    if (!store || unreadNotifications.length === 0) return
    const batch = writeBatch(db)
    unreadNotifications.slice(0, 50).forEach((n) => {
      batch.update(sdoc(store.id, 'notifications', n.id), { read: true })
    })
    batch.commit().catch(() => undefined)
  }

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (blocked) {
    async function reactivateAsAdmin() {
      if (!user) return
      setReactivating(true)
      try {
        if (profile?.disabled) await updateDoc(doc(db, 'users', user.uid), { disabled: false })
        if (store?.status === 'disabled') await updateDoc(doc(db, 'stores', store.id), { status: 'active' })
        toast('تمت إعادة التفعيل بنجاح')
      } catch (e) {
        toast(authError(e), false)
      } finally {
        setReactivating(false)
      }
    }

    return (
      <div className="grid min-h-full place-items-center p-6">
        <div className="card max-w-md space-y-4 p-8 text-center">
          <p className="font-bold text-rose-600">{blocked}</p>
          {isAdmin && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p>أنت مسجّل كمدير للمنصة، ويمكنك إعادة تفعيل المتجر أو الحساب مباشرة أو الدخول إلى لوحة الإدارة.</p>
              <div className="flex flex-col gap-2">
                {(store?.status === 'disabled' || profile?.disabled) && (
                  <button type="button" disabled={reactivating} className="btn-brand w-full" onClick={reactivateAsAdmin}>
                    {reactivating ? 'جارٍ التفعيل…' : 'إعادة التفعيل الآن'}
                  </button>
                )}
                <Link to="/admin" className="btn-primary w-full">فتح لوحة إدارة المنصة</Link>
              </div>
            </div>
          )}
          <button className="btn-ghost w-full" onClick={logout}>تسجيل الخروج</button>
        </div>
      </div>
    )
  }
  if (!store || !member) {
    return <CreateStoreView />
  }

  const items = modules.filter((m) => m.key && can(m.key))
  const current = modules.find((m) => (m.path === '/' ? pathname === '/' : pathname.startsWith(m.path)))
  const showDailySubmitBar = ['/products', '/expenses', '/sales', '/purchases', '/customers'].some((p) => pathname.startsWith(p))
  const latestUnread = unreadNotifications[0]

  const nav = (
    <nav className="flex flex-col gap-1 p-3">
      {items.map(({ path, key, title, icon: Icon }) => {
        const locked =
          (key === 'aiSales' && !plan.features.aiSales) ||
          (key === 'suppliers' && !plan.features.suppliers) ||
          (key === 'employees' && !plan.features.employees)
        return (
          <NavLink
            key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white text-navy-900 shadow' : 'text-navy-100 hover:bg-white/10'}`}
          >
            <Icon size={19} />
            <span className="truncate">{title}</span>
            {locked && <Lock size={14} className="ms-auto shrink-0 opacity-75" />}
          </NavLink>
        )
      })}
      <NavLink to="/profile" onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white text-navy-900 shadow' : 'text-navy-100 hover:bg-white/10'}`}>
        <UserCircle size={19} /> ملفي الشخصي
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin" className="flex items-center gap-3 rounded-xl bg-brand-500/20 px-3 py-2.5 text-sm font-semibold text-white hover:bg-brand-500/30">
          <ShieldCheck size={19} /> إدارة المنصة
        </NavLink>
      )}
      <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-100 hover:bg-white/10">
        <LogOut size={19} /> تسجيل الخروج
      </button>
    </nav>
  )

  const homePath = firstPage()
  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto bg-navy-900 print:hidden lg:block">
        <div className="p-5"><StoreBrand store={store} /></div>
        {nav}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 right-0 w-72 overflow-y-auto bg-navy-900">
            <div className="flex items-center justify-between p-5">
              <StoreBrand store={store} />
              <button aria-label="إغلاق القائمة" onClick={() => setOpen(false)} className="text-white"><X /></button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur print:hidden lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button aria-label="فتح القائمة" className="lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
            <StoreIcon store={store} />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold leading-tight text-navy-900">{current?.title ?? store.name}</h1>
              <div className="truncate text-xs text-slate-500">{store.name} · {ROLE_LABELS[member.role]} · باقة {plan.name}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton compact />
            <BackButton fallbackTo={homePath} />
            <Alerts
              notifications={notifications}
              products={products}
              onOpenNotification={openNotification}
              onMarkAllRead={markAllRead}
            />
          </div>
        </header>
        <main key={pathname} className="page-enter flex-1 p-4 lg:p-8">
          {canSeeReports && latestUnread && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => openNotification(latestUnread)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openNotification(latestUnread)
                }
              }}
              className={`mb-5 flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm transition print:hidden ${
                latestUnread.kind === 'low_stock' || latestUnread.kind === 'subscription'
                  ? 'border-amber-400/50 bg-amber-50 hover:bg-amber-100/70'
                  : 'border-brand-500/40 bg-brand-50 hover:bg-brand-100/70'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${
                  latestUnread.kind === 'low_stock' || latestUnread.kind === 'subscription' ? 'bg-amber-600' : 'bg-brand-600'
                }`}>
                  {latestUnread.kind === 'low_stock'
                    ? <AlertTriangle size={20} />
                    : latestUnread.kind === 'subscription'
                      ? <Crown size={20} />
                      : <BellRing size={20} />}
                </div>
                <div>
                  <div className={`text-xs font-extrabold ${
                    latestUnread.kind === 'low_stock' || latestUnread.kind === 'subscription' ? 'text-amber-700' : 'text-brand-700'
                  }`}>{latestUnread.greeting || 'مرحبًا'}</div>
                  <div className="text-base font-extrabold text-navy-900">{latestUnread.message || 'التقرير جاهز'}</div>
                  <p className="mt-0.5 text-xs text-slate-700">{latestUnread.detail}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-white ${
                  latestUnread.kind === 'low_stock' || latestUnread.kind === 'subscription' ? 'bg-amber-600' : 'bg-brand-600'
                }`}>
                  {latestUnread.kind === 'low_stock'
                    ? 'مراجعة المخزون'
                    : latestUnread.kind === 'subscription'
                      ? 'تفاصيل الاشتراك'
                      : 'عرض التقرير'} <ArrowLeft size={14} />
                </span>
                <button
                  type="button"
                  onClick={(e) => dismissNotification(e, latestUnread)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  تجاهل
                </button>
              </div>
            </div>
          )}
          <Outlet />
          {showDailySubmitBar && <DailySubmitBar />}
        </main>
      </div>
    </div>
  )
}
