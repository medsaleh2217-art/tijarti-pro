import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, Navigate, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { Guard, PlanGate } from './components/Guard'
import { useAuth } from './lib/auth'
import Auth from './pages/Auth'
import { Spinner } from './components/ui'
import { OfflineIndicator } from './components/PWAControls'
const Landing = lazy(() => import('./pages/Landing'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Products = lazy(() => import('./pages/Products'))
const Sales = lazy(() => import('./pages/Sales'))
const AiSales = lazy(() => import('./pages/AiSales'))
const Purchases = lazy(() => import('./pages/Purchases'))
const Parties = lazy(() => import('./pages/Parties'))
const Expenses = lazy(() => import('./pages/Expenses'))
const Invoices = lazy(() => import('./pages/Invoices'))
const Cash = lazy(() => import('./pages/Cash'))
const Reports = lazy(() => import('./pages/Reports'))
const DailyReport = lazy(() => import('./pages/DailyReport'))
const Employees = lazy(() => import('./pages/Employees'))
const Subscription = lazy(() => import('./pages/Subscription'))
const Settings = lazy(() => import('./pages/Settings'))
const Profile = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))

function Suppliers() {
  const { plan } = useAuth()
  return <PlanGate ok={plan.features.suppliers} text="إدارة الموردين متاحة في الباقة الاحترافية وما فوق"><Parties kind="supplier" /></PlanGate>
}

function AiSalesGuarded() {
  const { plan } = useAuth()
  return (
    <PlanGate ok={plan.features.aiSales} text="المساعد الذكي للمبيعات متاح في الباقة الاحترافية وباقة الأعمال فقط">
      <AiSales />
    </PlanGate>
  )
}

const DEFAULT_SEO = {
  title: 'تجارتي برو | إدارة المحلات والمبيعات والمخزون في موريتانيا',
  description:
    'نظام تجارتي برو (Tijarti PRO) لإدارة المحلات في موريتانيا بالأوقية MRU: نقطة بيع بالباركود، المخزون، ديون الزبائن والأرباح. ابدأ مجاناً.',
}

const ROUTE_SEO: Record<string, { title: string; description: string }> = {
  '/register': {
    title: 'إنشاء حساب متجر مجاني | تجارتي برو — Tijarti PRO',
    description:
      'أنشئ حساب متجرك مجاناً في تجارتي برو لإدارة المبيعات والمخزون وديون الزبائن بالأوقية الموريتانية MRU في دقائق.',
  },
  '/login': {
    title: 'تسجيل الدخول | تجارتي برو — نظام إدارة المحلات في موريتانيا',
    description:
      'سجّل الدخول إلى حساب متجرك أو حساب الموظف في تجارتي برو لمتابعة نقطة البيع والمخزون والفواتير والديون.',
  },
  '/forgot': {
    title: 'استعادة كلمة المرور | تجارتي برو — Tijarti PRO',
    description: 'استعد الوصول إلى حساب متجرك في نظام تجارتي برو لإدارة المحلات التجارية.',
  },
}

function setMetaByName(name: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.appendChild(el)
  }
  el.content = content
}

function setMetaByProp(property: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute('property', property)
    document.head.appendChild(el)
  }
  el.content = content
}

function SeoMetaSync() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  useEffect(() => {
    const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')
    const cleanUrl = `${window.location.origin}${normalizedPath}`
    const seo = !user && ROUTE_SEO[normalizedPath] ? ROUTE_SEO[normalizedPath] : DEFAULT_SEO

    document.title = seo.title
    setMetaByName('description', seo.description)
    setMetaByName('twitter:title', seo.title)
    setMetaByName('twitter:description', seo.description)
    setMetaByName('twitter:url', cleanUrl)
    setMetaByProp('og:title', seo.title)
    setMetaByProp('og:description', seo.description)
    setMetaByProp('og:url', cleanUrl)

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = cleanUrl

    const isPublicIndexable =
      (!user && normalizedPath === '/') || normalizedPath === '/login' || normalizedPath === '/register'
    setMetaByName('robots', isPublicIndexable ? 'index, follow' : 'noindex, nofollow')
  }, [pathname, user])
  return null
}

function RootEntry() {
  const { user, loading, isAdmin, siteConfig } = useAuth()
  const { pathname } = useLocation()
  if (loading) return <Spinner />
  if (siteConfig.maintenanceMode && !isAdmin) {
    return (
      <div className="grid min-h-full place-items-center bg-[#f4f7fb] p-6">
        <div className="card max-w-md space-y-4 p-8 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-navy-900 text-xl font-extrabold text-white">ت</div>
          <h1 className="text-xl font-extrabold text-navy-900">تجارتي برو — صيانة مؤقتة</h1>
          <p className="text-sm leading-relaxed text-slate-600">{siteConfig.maintenanceMessage}</p>
          <div className="pt-2">
            <a href="/login" className="text-xs font-bold text-navy-700 hover:underline">دخول الإدارة / المالك</a>
          </div>
        </div>
      </div>
    )
  }
  if (!user && pathname === '/') return <Landing />
  return <Layout />
}

export default function App() {
  return (
    <BrowserRouter>
      <SeoMetaSync />
      <OfflineIndicator />
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/forgot" element={<Auth mode="forgot" />} />
        <Route path="/admin" element={<Admin />} />
        <Route element={<RootEntry />}>
          <Route index element={<Guard page="dashboard"><Dashboard /></Guard>} />
          <Route path="sales" element={<Guard page="sales"><Sales /></Guard>} />
          <Route path="ai-sales" element={<Guard page="aiSales"><AiSalesGuarded /></Guard>} />
          <Route path="products" element={<Guard page="products"><Products /></Guard>} />
          <Route path="purchases" element={<Guard page="purchases"><Purchases /></Guard>} />
          <Route path="customers" element={<Guard page="customers"><Parties kind="customer" /></Guard>} />
          <Route path="suppliers" element={<Guard page="suppliers"><Suppliers /></Guard>} />
          <Route path="expenses" element={<Guard page="expenses"><Expenses /></Guard>} />
          <Route path="invoices" element={<Guard page="invoices"><Invoices /></Guard>} />
          <Route path="cash" element={<Guard page="cash"><Cash /></Guard>} />
          <Route path="reports" element={<Guard page="reports"><Reports /></Guard>} />
          <Route path="daily-report" element={<Guard page="dailyReport"><DailyReport /></Guard>} />
          <Route path="employees" element={<Guard page="employees"><Employees /></Guard>} />
          <Route path="subscription" element={<Guard page="subscription"><Subscription /></Guard>} />
          <Route path="settings" element={<Guard page="settings"><Settings /></Guard>} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
