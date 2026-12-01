import { describe, expect, it } from 'vitest'
import { effectiveMinStock, evaluateAutoAlerts, isProductLowStock } from '../lib/alerts'
import { PLAN_DURATION_DAY_MS } from '../lib/subscription'
import type { Product, StoreDoc, WithId } from '../lib/types'

const NOW = new Date(2026, 10, 29, 12, 0, 0).getTime()

const makeProduct = (overrides: Partial<WithId<Product>> = {}): WithId<Product> => ({
  id: 'prod1',
  name: 'شاي أخضر',
  unit: 'علبة',
  buy: 100,
  sell: 150,
  qty: 10,
  min: 5,
  createdAt: NOW - PLAN_DURATION_DAY_MS,
  ...overrides,
})

const makeStore = (overrides: Partial<StoreDoc> = {}): StoreDoc => ({
  name: 'متجر النور',
  ownerId: 'u1',
  planId: 'pro',
  planExpiresAt: NOW + 10 * PLAN_DURATION_DAY_MS,
  status: 'active',
  currency: 'MRU',
  createdAt: NOW - 30 * PLAN_DURATION_DAY_MS,
  ...overrides,
})

describe('effectiveMinStock & isProductLowStock', () => {
  it('prefers product min over store defaultMinStock when product min > 0', () => {
    expect(effectiveMinStock({ min: 8 }, { defaultMinStock: 3 })).toBe(8)
    expect(effectiveMinStock({ min: 0 }, { defaultMinStock: 4 })).toBe(4)
  })

  it('triggers when qty reaches or drops below threshold, or qty <= 0', () => {
    expect(isProductLowStock(makeProduct({ qty: 5, min: 5 }), makeStore())).toBe(true)
    expect(isProductLowStock(makeProduct({ qty: 6, min: 5 }), makeStore())).toBe(false)
    expect(isProductLowStock(makeProduct({ qty: 3, min: 0 }), makeStore({ defaultMinStock: 4 }))).toBe(true)
    expect(isProductLowStock(makeProduct({ qty: 0, min: 0 }), makeStore({ defaultMinStock: 0 }))).toBe(true)
  })
})

describe('evaluateAutoAlerts', () => {
  it('generates low_stock alerts for products reaching minimum threshold and out-of-stock items', () => {
    const alerts = evaluateAutoAlerts({
      store: makeStore({ defaultMinStock: 2 }),
      products: [
        makeProduct({ id: 'p1', name: 'أرز', qty: 5, min: 5 }),
        makeProduct({ id: 'p2', name: 'سكر', qty: 0, min: 3 }),
        makeProduct({ id: 'p3', name: 'زيت', qty: 12, min: 4 }),
      ],
      planName: 'الاحترافية',
      byUid: 'u1',
      byName: 'أحمد',
      now: NOW,
    })

    expect(alerts).toHaveLength(2)
    expect(alerts[0].id).toBe('low_p1_2026-11-29')
    expect(alerts[0].data.kind).toBe('low_stock')
    expect(alerts[0].data.message).toContain('وصل للحد الأدنى')
    expect(alerts[1].data.message).toContain('نفد المخزون')
  })

  it('generates subscription alert within configured subAlertDays and on expiration', () => {
    const expSoon = NOW + 2 * PLAN_DURATION_DAY_MS
    const soonAlerts = evaluateAutoAlerts({
      store: makeStore({ planId: 'pro', planExpiresAt: expSoon, subAlertDays: 3 }),
      products: [],
      planName: 'الاحترافية',
      byUid: 'u1',
      byName: 'أحمد',
      now: NOW,
    })
    expect(soonAlerts).toHaveLength(1)
    expect(soonAlerts[0].id).toBe(`sub_expiring_pro_${expSoon}`)
    expect(soonAlerts[0].data.kind).toBe('subscription')
    expect(soonAlerts[0].data.targetPath).toBe('/subscription')
    expect(soonAlerts[0].data.message).toContain('قارب على الانتهاء')

    const expPast = NOW - 1000
    const expiredAlerts = evaluateAutoAlerts({
      store: makeStore({ planId: 'pro', planExpiresAt: expPast }),
      products: [],
      planName: 'الاحترافية',
      byUid: 'u1',
      byName: 'أحمد',
      now: NOW,
    })
    expect(expiredAlerts).toHaveLength(1)
    expect(expiredAlerts[0].id).toBe(`sub_expired_pro_${expPast}`)
    expect(expiredAlerts[0].data.message).toContain('انتهى اشتراك')
  })

  it('does not generate subscription alert when plenty of time remains', () => {
    const alerts = evaluateAutoAlerts({
      store: makeStore({ planId: 'pro', planExpiresAt: NOW + 15 * PLAN_DURATION_DAY_MS, subAlertDays: 3 }),
      products: [],
      planName: 'الاحترافية',
      byUid: 'u1',
      byName: 'أحمد',
      now: NOW,
    })
    expect(alerts).toHaveLength(0)
  })
})
