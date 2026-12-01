import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'حدث خطأ غير متوقع' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-full place-items-center p-6">
          <div className="card max-w-lg space-y-3 p-6 text-center">
            <h1 className="text-xl font-extrabold text-rose-600">حدث خطأ في التطبيق</h1>
            <p className="text-sm text-slate-600">يرجى إعادة تحميل الصفحة. إذا استمرت المشكلة، تحقق من الصلاحيات وإعدادات Firebase.</p>
            <button className="btn-primary" onClick={() => window.location.reload()}>
              إعادة تحميل
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
