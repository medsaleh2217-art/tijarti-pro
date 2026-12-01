import { describe, expect, it } from 'vitest'
import { DEFAULT_PLANS, formatProductLimit, normalizePlan } from '../lib/perms'
import {
  ADMIN_EMAIL,
  DEFAULT_PAYMENT_METHODS,
  PLAN_DURATION_DAY_MS,
  addCalendarMonths,
  calcApprovedExpiry,
  calcSubscriptionPeriod,
  getRequestPeriod,
  getStoreExpiry,
  isRequestExpired,
  isStorePlanExpired,
  isVerifiedPlatformAdmin,
  resolvePaymentMethods,
  sanitizePaymentMethods,
} from '../lib/subscription'

describe('حدود الباقات وميزة الذكاء الاصطناعي', () => {
  it('تفرض الحدود الصحيحة للمنتجات: 10 للمجانية و500 للاحترافية وغير محدودة للأعمال', () => {
    const free = DEFAULT_PLANS.find((p) => p.id === 'free')!
    const pro = DEFAULT_PLANS.find((p) => p.id === 'pro')!
    const biz = DEFAULT_PLANS.find((p) => p.id === 'business')!

    expect(free.maxProducts).toBe(10)
    expect(pro.maxProducts).toBe(500)
    expect(biz.maxProducts).toBe(-1)

    expect(free.features.aiSales).toBe(false)
    expect(pro.features.aiSales).toBe(true)
    expect(biz.features.aiSales).toBe(true)

    expect(formatProductLimit(free.maxProducts)).toBe('حتى 10 منتجات')
    expect(formatProductLimit(pro.maxProducts)).toBe('حتى 500 منتج')
    expect(formatProductLimit(biz.maxProducts)).toBe('منتجات غير محدودة')
  })

  it('تمنع التجاوز عند تطبيع مستندات الباقات القديمة القادمة من قاعدة البيانات', () => {
    const staleFree = normalizePlan({
      id: 'free',
      maxProducts: 50,
      features: { suppliers: false, employees: false, fullReports: false, backup: false, advancedInvoices: false, aiSales: true },
    })
    expect(staleFree.maxProducts).toBe(10)
    expect(staleFree.features.aiSales).toBe(false)

    const stalePro = normalizePlan({ id: 'pro', maxProducts: 2000 })
    expect(stalePro.maxProducts).toBe(500)
    expect(stalePro.features.aiSales).toBe(true)

    const staleBiz = normalizePlan({ id: 'business', maxProducts: 100 })
    expect(staleBiz.maxProducts).toBe(-1)
    expect(staleBiz.features.aiSales).toBe(true)
  })
})

describe('إدارة الاشتراكات وصلاحية المدير', () => {
  it('يسمح بالوصول إلى لوحة الإدارة حصراً للبريد المؤكد medsaleh2217@gmail.com', () => {
    expect(isVerifiedPlatformAdmin({ email: ADMIN_EMAIL, emailVerified: true })).toBe(true)
    expect(isVerifiedPlatformAdmin({ email: 'MedSaleh2217@gmail.com', emailVerified: true })).toBe(true)
    expect(isVerifiedPlatformAdmin({ email: ADMIN_EMAIL, emailVerified: false })).toBe(false)
    expect(isVerifiedPlatformAdmin({ email: 'owner@example.com', emailVerified: true })).toBe(false)
    expect(isVerifiedPlatformAdmin(null)).toBe(false)
  })

  it('يقرأ تاريخ الانتهاء من planExpiresAt مع دعم التوافق مع planExpires', () => {
    expect(getStoreExpiry({ planExpiresAt: 2000, planExpires: 1000 })).toBe(2000)
    expect(getStoreExpiry({ planExpires: 1000 })).toBe(1000)
    expect(getStoreExpiry({ planExpiresAt: null, planExpires: null })).toBeNull()
  })

  it('يكتشف انتهاء الاشتراك المدفوع ويعيده منطقياً إلى المجانية', () => {
    const now = 1_700_000_000_000
    expect(isStorePlanExpired({ planId: 'free', planExpiresAt: now - 1000 }, now)).toBe(false)
    expect(isStorePlanExpired({ planId: 'pro', planExpiresAt: now + 60_000 }, now)).toBe(false)
    expect(isStorePlanExpired({ planId: 'pro', planExpiresAt: now }, now)).toBe(true)
    expect(isStorePlanExpired({ planId: 'business', planExpiresAt: now - 1000 }, now)).toBe(true)
  })

  it('يحسب الأشهر التقويمية بدقة ويضبط تاريخ البداية والانتهاء عند التجديد أو الترقية', () => {
    const jan31 = new Date(2026, 0, 31, 10, 0, 0).getTime()
    const feb28 = new Date(2026, 1, 28, 10, 0, 0).getTime()
    expect(addCalendarMonths(jan31, 1)).toBe(feb28)

    const nov29 = new Date(2026, 10, 29, 12, 0, 0).getTime()
    const dec29 = new Date(2026, 11, 29, 12, 0, 0).getTime()
    expect(addCalendarMonths(nov29, 1)).toBe(dec29)

    const pNew = calcSubscriptionPeriod({ planId: 'free' }, 'pro', 1, nov29)
    expect(pNew).toEqual({ startsAt: nov29, expiresAt: dec29 })

    const existingExp = nov29 + 10 * PLAN_DURATION_DAY_MS
    expect(calcSubscriptionPeriod({ planId: 'pro', planExpiresAt: existingExp }, 'pro', 1, nov29)).toEqual({
      startsAt: existingExp,
      expiresAt: addCalendarMonths(existingExp, 1),
    })
    expect(calcApprovedExpiry({ planId: 'pro', planExpiresAt: existingExp }, 'business', 1, nov29)).toBe(dec29)
    expect(calcApprovedExpiry({ planId: 'pro', planExpiresAt: nov29 - 5000 }, 'pro', 1, nov29)).toBe(dec29)

    const fallbackReq = getRequestPeriod({ createdAt: nov29, months: 1 })
    expect(fallbackReq).toEqual({ startsAt: nov29, expiresAt: dec29 })
    expect(isRequestExpired({ status: 'approved', createdAt: nov29, months: 1 }, dec29)).toBe(true)
    expect(isRequestExpired({ status: 'approved', createdAt: nov29, months: 1 }, dec29 - 1000)).toBe(false)
  })

  it('يدير أرقام الدفع القابلة للتعديل والإضافة مع التوافق مع الرقم الافتراضي لبنكيلي', () => {
    const fallback = resolvePaymentMethods({})
    expect(fallback).toEqual(DEFAULT_PAYMENT_METHODS)
    expect(fallback[0].number).toBe('20938177')

    const updated = resolvePaymentMethods({
      paymentMethods: [
        { id: 'bankily-1', provider: ' بنكيلي ', number: ' 44556677 ', accountName: ' الحساب الرئيسي ', active: true },
        { id: 'masrvi-1', provider: 'مصرفي', number: '33221100', note: 'تحويل فوري', active: false },
        { id: 'empty-1', provider: '', number: '12345', active: true },
      ],
    })
    expect(updated).toHaveLength(2)
    expect(updated[0]).toEqual({
      id: 'bankily-1',
      provider: 'بنكيلي',
      number: '44556677',
      accountName: 'الحساب الرئيسي',
      active: true,
    })
    expect(updated[1]).toEqual({
      id: 'masrvi-1',
      provider: 'مصرفي',
      number: '33221100',
      note: 'تحويل فوري',
      active: false,
    })

    expect(resolvePaymentMethods({ paymentMethods: [] })).toEqual([])
    expect(sanitizePaymentMethods([{ id: 's1', provider: 'السداد', number: '41002200', active: true }])).toHaveLength(1)
  })
})
