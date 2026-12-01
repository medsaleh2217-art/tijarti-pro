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

function SeoMetaSync() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  useEffect(() => {
    const cleanUrl = `${window.location.origin}${pathname}`
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = cleanUrl

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]')
    if (!ogUrl) {
      ogUrl = document.createElement('meta')
      ogUrl.setAttribute('property', 'og:url')
      document.head.appendChild(ogUrl)
    }
    ogUrl.content = cleanUrl

    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    const isPublicIndexable =
      (!user && pathname === '/') || pathname === '/login' || pathname === '/register'
    robots.content = isPublicIndexable ? 'index, follow' : 'noindex, nofollow'
  }, [pathname, user])
  return null
}

function RootEntry() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  if (loading) return <Spinner />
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
