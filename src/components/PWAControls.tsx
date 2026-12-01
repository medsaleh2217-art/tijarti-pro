import { useState } from 'react'
import { Download, Share, Smartphone, WifiOff } from 'lucide-react'
import { useOnlineStatus, usePWAInstall } from '../lib/pwa'
import { Modal } from './ui'

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean
  className?: string
}) {
  const { mode, install } = usePWAInstall()
  const [showIOSGuide, setShowIOSGuide] = useState(false)

  if (mode === 'hidden') return null

  const label = compact ? 'تثبيت' : 'تثبيت التطبيق'

  return (
    <>
      <button
        type="button"
        aria-label="تثبيت التطبيق"
        onClick={() => {
          if (mode === 'prompt') {
            void install()
          } else {
            setShowIOSGuide(true)
          }
        }}
        className={`btn-ghost whitespace-nowrap shrink-0 !border-navy-200 !bg-navy-50 !px-3 !py-1.5 !text-navy-900 hover:!bg-navy-100 print:hidden ${className}`.trim()}
      >
        <Download size={16} />
        <span>{label}</span>
      </button>

      {showIOSGuide && (
        <Modal title="تثبيت تجارتي برو على iPhone / iPad" onClose={() => setShowIOSGuide(false)}>
          <div className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3 rounded-xl bg-navy-50 p-3.5 text-navy-900">
              <Smartphone size={20} className="mt-0.5 shrink-0" />
              <p className="leading-relaxed">
                يمكنك تثبيت <b>تجارتي برو</b> كتطبيق مستقل على شاشتك الرئيسية للوصول السريع والعمل بسلاسة.
              </p>
            </div>
            <ol className="list-inside list-decimal space-y-2 leading-relaxed">
              <li>
                اضغط على زر <span className="inline-flex items-center gap-1 font-bold text-navy-900">المشاركة <Share size={14} /></span> في شريط متصفح Safari.
              </li>
              <li>
                مرّر للأسفل ثم اختر <b className="text-navy-900">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</b>.
              </li>
              <li>
                اضغط <b className="text-navy-900">إضافة</b> لإكمال التثبيت.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-primary w-full"
            >
              فهمت
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus()
  if (isOnline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 start-4 z-[90] flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg print:hidden"
    >
      <WifiOff size={15} className="shrink-0" />
      <span>وضع عدم الاتصال — يتم استخدام البيانات المحفوظة محلياً</span>
    </div>
  )
}
