import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './components/ui'
import { registerSW } from 'virtual:pwa-register'
import { ErrorBoundary } from './components/ErrorBoundary'
import { configured } from './lib/firebase'
import { initPWAInstallListeners } from './lib/pwa'

initPWAInstallListeners()
registerSW({ immediate: true })

function Setup() {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <div className="card max-w-xl space-y-3 p-8">
        <h1 className="text-xl font-extrabold text-navy-900">إعداد Firebase مطلوب</h1>
        <p className="text-slate-600">أنشئ ملف <code dir="ltr">.env</code> في جذر المشروع (انسخ <code dir="ltr">.env.example</code>) وضع فيه مفاتيح مشروع Firebase، ثم أعد تشغيل المشروع. التفاصيل في ملف README.</p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {configured ? (
      <ErrorBoundary>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </ErrorBoundary>
    ) : (
      <Setup />
    )}
  </StrictMode>,
)
