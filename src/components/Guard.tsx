import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import type { PageKey } from '../lib/perms'
import { Locked } from './ui'

export function Guard({ page, children }: { page: PageKey; children: ReactNode }) {
  const { can, firstPage } = useAuth()
  if (!can(page)) {
    const to = firstPage()
    return to === '/profile' ? <Locked text="ليست لديك صلاحية لعرض هذه الصفحة" /> : <Navigate to={to} replace />
  }
  return <>{children}</>
}

export function PlanGate({ ok, children, text }: { ok: boolean; children: ReactNode; text: string }) {
  const { can } = useAuth()
  if (ok) return <>{children}</>
  return (
    <Locked
      text={text}
      action={can('subscription') ? <Link to="/subscription" className="btn-brand">عرض الباقات والترقية</Link> : undefined}
    />
  )
}
