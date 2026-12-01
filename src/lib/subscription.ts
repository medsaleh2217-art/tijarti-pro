import type { PaymentMethodAccount, PlatformSettings, StoreDoc, SubRequest } from './types'

export const ADMIN_EMAIL = 'medsaleh2217@gmail.com'
export const PLAN_DURATION_DAY_MS = 86400000

export const DEFAULT_PAYMENT_METHODS: PaymentMethodAccount[] = [
  {
    id: 'bankily-default',
    provider: 'بنكيلي (Bankily)',
    number: '20938177',
    active: true,
  },
]

export const MAX_PAYMENT_METHODS = 10

export function sanitizePaymentMethods(list: PaymentMethodAccount[]): PaymentMethodAccount[] {
  return list
    .map((m, idx) => ({
      id: (m.id || `method-${idx + 1}`).trim().slice(0, 64),
      provider: (m.provider ?? '').trim().slice(0, 80),
      number: (m.number ?? '').trim().slice(0, 40),
      ...(m.accountName?.trim() ? { accountName: m.accountName.trim().slice(0, 100) } : {}),
      ...(m.note?.trim() ? { note: m.note.trim().slice(0, 200) } : {}),
      active: m.active !== false,
    }))
    .filter((m) => m.provider.length > 0 && m.number.length > 0)
    .slice(0, MAX_PAYMENT_METHODS)
}

export function resolvePaymentMethods(
  settings?: Pick<PlatformSettings, 'paymentMethods'> | null,
): PaymentMethodAccount[] {
  if (!settings || settings.paymentMethods === undefined) {
    return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }))
  }
  return sanitizePaymentMethods(settings.paymentMethods)
}

export function isVerifiedPlatformAdmin(user?: { email?: string | null; emailVerified?: boolean } | null): boolean {
  return !!user && user.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified === true
}

export function addCalendarMonths(startMs: number, months: number): number {
  const safeMonths = Math.max(0, Math.trunc(months))
  const d = new Date(startMs)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + safeMonths)
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, lastDay))
  return d.getTime()
}

export function getStoreExpiry(s?: Pick<StoreDoc, 'planExpiresAt' | 'planExpires'> | null): number | null {
  return s?.planExpiresAt ?? s?.planExpires ?? null
}

export function isStorePlanExpired(
  s?: Pick<StoreDoc, 'planId' | 'planExpiresAt' | 'planExpires'> | null,
  now = Date.now(),
): boolean {
  if (!s || s.planId === 'free') return false
  const exp = getStoreExpiry(s)
  return exp != null && exp <= now
}

export function calcSubscriptionPeriod(
  store: Pick<StoreDoc, 'planId' | 'planExpiresAt' | 'planExpires'> | null | undefined,
  targetPlanId: string,
  months: number,
  now = Date.now(),
): { startsAt: number; expiresAt: number } {
  const curExp = getStoreExpiry(store) ?? 0
  const startsAt = store?.planId === targetPlanId && curExp > now ? curExp : now
  return { startsAt, expiresAt: addCalendarMonths(startsAt, months) }
}

export function calcApprovedExpiry(
  store: Pick<StoreDoc, 'planId' | 'planExpiresAt' | 'planExpires'> | null | undefined,
  targetPlanId: string,
  months: number,
  now = Date.now(),
): number {
  return calcSubscriptionPeriod(store, targetPlanId, months, now).expiresAt
}

export function getRequestPeriod(
  r: Pick<SubRequest, 'startsAt' | 'expiresAt' | 'decidedAt' | 'createdAt' | 'months'>,
): { startsAt: number; expiresAt: number } {
  const startsAt = r.startsAt ?? r.decidedAt ?? r.createdAt
  const expiresAt = r.expiresAt ?? addCalendarMonths(startsAt, r.months)
  return { startsAt, expiresAt }
}

export function isRequestExpired(
  r: Pick<SubRequest, 'status' | 'startsAt' | 'expiresAt' | 'decidedAt' | 'createdAt' | 'months'>,
  now = Date.now(),
): boolean {
  return r.status === 'approved' && getRequestPeriod(r).expiresAt <= now
}
