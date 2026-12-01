import { ymd } from './calc'
import { formatDate, formatNum } from './format'
import { PLAN_DURATION_DAY_MS, getStoreExpiry } from './subscription'
import type { Product, StoreDoc, StoreNotification, WithId } from './types'

export const DEFAULT_SUB_ALERT_DAYS = 3

const safeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'item'
const clip = (s: string, max: number) => s.trim().slice(0, max)

export function effectiveMinStock(
  product: Pick<Product, 'min'>,
  store?: Pick<StoreDoc, 'defaultMinStock'> | null,
): number {
  const ownMin = typeof product.min === 'number' && Number.isFinite(product.min) ? Math.max(0, product.min) : 0
  if (ownMin > 0) return ownMin
  const storeMin = typeof store?.defaultMinStock === 'number' && Number.isFinite(store.defaultMinStock) ? Math.max(0, store.defaultMinStock) : 0
  return storeMin
}

export function isProductLowStock(
  product: Pick<Product, 'qty' | 'min'>,
  store?: Pick<StoreDoc, 'defaultMinStock'> | null,
): boolean {
  const threshold = effectiveMinStock(product, store)
  if (threshold > 0) return product.qty <= threshold
  return product.qty <= 0
}

export function buildLowStockAlert({
  product,
  store,
  byUid,
  byName,
  now = Date.now(),
}: {
  product: WithId<Product>
  store?: Pick<StoreDoc, 'defaultMinStock'> | null
  byUid: string
  byName: string
  now?: number
}): { id: string; data: StoreNotification } {
  const today = ymd(now)
  const threshold = effectiveMinStock(product, store)
  const isOut = product.qty <= 0
  const message = isOut
    ? clip(`نفد المخزون: ${product.name}`, 160)
    : clip(`وصل للحد الأدنى: ${product.name}`, 160)
  const detail = isOut
    ? clip(`الكمية الحالية 0 ${product.unit} (الحد الأدنى المحدد: ${formatNum(threshold)} ${product.unit}).`, 400)
    : clip(`الكمية الحالية ${formatNum(product.qty)} ${product.unit} (الحد الأدنى المحدد: ${formatNum(threshold)} ${product.unit}).`, 400)

  return {
    id: `low_${safeId(product.id)}_${today}`,
    data: {
      kind: 'low_stock',
      greeting: 'تنبيه المخزون',
      message,
      detail,
      productId: product.id,
      targetPath: '/products?stock=alert',
      date: today,
      byName: clip(byName || 'النظام', 120),
      byUid,
      read: false,
      createdAt: now,
    },
  }
}

export function buildExpiringSubscriptionAlert({
  store,
  planName,
  byUid,
  byName,
  now = Date.now(),
}: {
  store: Pick<StoreDoc, 'planId' | 'planExpiresAt' | 'planExpires' | 'subAlertDays'>
  planName: string
  byUid: string
  byName: string
  now?: number
}): { id: string; data: StoreNotification } | null {
  if (store.planId === 'free') return null
  const expiresAt = getStoreExpiry(store)
  if (!expiresAt || expiresAt <= now) return null
  const alertDays = Math.min(90, Math.max(1, Math.trunc(store.subAlertDays ?? DEFAULT_SUB_ALERT_DAYS)))
  const diff = expiresAt - now
  if (diff > alertDays * PLAN_DURATION_DAY_MS) return null

  const today = ymd(now)
  const remainingText = diff < PLAN_DURATION_DAY_MS
    ? `${Math.max(1, Math.ceil(diff / 3600000))} ساعة`
    : `${Math.max(1, Math.ceil(diff / PLAN_DURATION_DAY_MS))} يوم`

  return {
    id: `sub_expiring_${safeId(store.planId)}_${expiresAt}`,
    data: {
      kind: 'subscription',
      greeting: 'تنبيه الاشتراك',
      message: clip(`اشتراك باقة ${planName} قارب على الانتهاء`, 160),
      detail: clip(`ينتهي الاشتراك بتاريخ ${formatDate(expiresAt)} (المتبقي: ${remainingText}). بادر بالتجديد قبل انتهاء المدة.`, 400),
      targetPath: '/subscription',
      date: today,
      byName: clip(byName || 'النظام', 120),
      byUid,
      read: false,
      createdAt: now,
    },
  }
}

export function buildExpiredSubscriptionAlert({
  planId,
  planName,
  expiresAt,
  byUid,
  byName,
  now = Date.now(),
}: {
  planId: string
  planName: string
  expiresAt: number
  byUid: string
  byName: string
  now?: number
}): { id: string; data: StoreNotification } {
  const today = ymd(now)
  return {
    id: `sub_expired_${safeId(planId)}_${expiresAt}`,
    data: {
      kind: 'subscription',
      greeting: 'تنبيه الاشتراك',
      message: clip(`انتهى اشتراك باقة ${planName}`, 160),
      detail: clip(`انتهت صلاحية الاشتراك بتاريخ ${formatDate(expiresAt)} وتم إرجاع المتجر للباقة المجانية. يمكنك التجديد من صفحة الاشتراك.`, 400),
      targetPath: '/subscription',
      date: today,
      byName: clip(byName || 'النظام', 120),
      byUid,
      read: false,
      createdAt: now,
    },
  }
}

export function evaluateAutoAlerts({
  store,
  products,
  planName,
  byUid,
  byName,
  now = Date.now(),
}: {
  store: Pick<StoreDoc, 'planId' | 'planExpiresAt' | 'planExpires' | 'defaultMinStock' | 'subAlertDays'>
  products: WithId<Product>[]
  planName: string
  byUid: string
  byName: string
  now?: number
}): Array<{ id: string; data: StoreNotification }> {
  const out: Array<{ id: string; data: StoreNotification }> = []

  for (const product of products) {
    if (isProductLowStock(product, store)) {
      out.push(buildLowStockAlert({ product, store, byUid, byName, now }))
    }
  }

  const exp = getStoreExpiry(store)
  if (store.planId !== 'free' && exp != null) {
    if (exp <= now) {
      out.push(buildExpiredSubscriptionAlert({ planId: store.planId, planName, expiresAt: exp, byUid, byName, now }))
    } else {
      const soon = buildExpiringSubscriptionAlert({ store, planName, byUid, byName, now })
      if (soon) out.push(soon)
    }
  }

  return out
}
