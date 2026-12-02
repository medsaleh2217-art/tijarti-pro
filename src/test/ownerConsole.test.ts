import { describe, expect, it } from 'vitest'
import { parsePlanDoc } from '../lib/perms'
import { DEFAULT_SITE_CONFIG, resolveSiteConfig, sanitizeSiteConfig } from '../lib/siteConfig'
import {
  getSuggestedSubcollections,
  inferFieldType,
  isValidFirestoreSegment,
  parseDocumentJsonInput,
  parseFieldValue,
  parseFirestorePath,
  stripDangerousKeys,
} from '../lib/firestoreConsole'

describe('parsePlanDoc (owner full control over plans)', () => {
  it('allows overriding price, maxProducts, and aiSales even on free/pro/business', () => {
    const editedFree = parsePlanDoc({
      id: 'free',
      name: 'مجانية موسعة',
      price: 150,
      maxProducts: 75,
      description: 'وصف مخصص',
      features: {
        suppliers: true,
        employees: true,
        fullReports: true,
        backup: true,
        advancedInvoices: true,
        aiSales: true,
      },
    })
    expect(editedFree.price).toBe(150)
    expect(editedFree.maxProducts).toBe(75)
    expect(editedFree.features.aiSales).toBe(true)
    expect(editedFree.features.suppliers).toBe(true)

    const limitedBusiness = parsePlanDoc({
      id: 'business',
      name: 'الأعمال المخصصة',
      price: 2500,
      maxProducts: 2000,
    })
    expect(limitedBusiness.price).toBe(2500)
    expect(limitedBusiness.maxProducts).toBe(2000)

    const unlimitedCustom = parsePlanDoc({
      id: 'vip',
      name: 'VIP',
      price: 5000,
      maxProducts: -5,
      description: 'باقة كبار التجار',
    })
    expect(unlimitedCustom.id).toBe('vip')
    expect(unlimitedCustom.maxProducts).toBe(-1)
    expect(unlimitedCustom.price).toBe(5000)
  })
})

describe('siteConfig helpers (CMS + safety)', () => {
  it('returns defaults when firestore doc is missing', () => {
    const resolved = resolveSiteConfig(null)
    expect(resolved).toEqual(DEFAULT_SITE_CONFIG)
  })

  it('resolves custom site content and maintenance mode', () => {
    const resolved = resolveSiteConfig({
      heroTitle: 'عنوان جديد للمتاجر',
      announcementEnabled: true,
      announcementText: 'تخفيض 30%',
      announcementLink: '/register',
      maintenanceMode: true,
    })
    expect(resolved.heroTitle).toBe('عنوان جديد للمتاجر')
    expect(resolved.announcementEnabled).toBe(true)
    expect(resolved.announcementText).toBe('تخفيض 30%')
    expect(resolved.announcementLink).toBe('/register')
    expect(resolved.maintenanceMode).toBe(true)
    expect(resolved.heroPrimaryCta).toBe(DEFAULT_SITE_CONFIG.heroPrimaryCta)
  })

  it('sanitizes unsafe javascript: announcement links and disables empty announcements', () => {
    const clean = sanitizeSiteConfig({
      ...DEFAULT_SITE_CONFIG,
      announcementEnabled: true,
      announcementText: 'إعلان',
      announcementLink: 'javascript:alert(1)',
    })
    expect(clean.announcementLink).toBeUndefined()
    expect(clean.announcementEnabled).toBe(true)

    const emptyAnnouncement = sanitizeSiteConfig({
      ...DEFAULT_SITE_CONFIG,
      announcementEnabled: true,
      announcementText: '   ',
      announcementLink: 'https://tijartipro.vercel.app',
    })
    expect(emptyAnnouncement.announcementEnabled).toBe(false)
    expect(emptyAnnouncement.announcementLink).toBe('https://tijartipro.vercel.app')
  })
})

describe('firestoreConsole helpers', () => {
  it('validates firestore path segments and detects collections vs documents', () => {
    expect(isValidFirestoreSegment('stores')).toBe(true)
    expect(isValidFirestoreSegment('plan_v2-pro')).toBe(true)
    expect(isValidFirestoreSegment('bad/segment')).toBe(false)
    expect(isValidFirestoreSegment('')).toBe(false)

    const col = parseFirestorePath('/stores/store_123/products/')
    expect(col.isCollection).toBe(true)
    expect(col.isDocument).toBe(false)
    expect(col.collectionPath).toBe('stores/store_123/products')
    expect(col.documentId).toBeNull()

    const docPath = parseFirestorePath('settings/site')
    expect(docPath.isCollection).toBe(false)
    expect(docPath.isDocument).toBe(true)
    expect(docPath.collectionPath).toBe('settings')
    expect(docPath.documentId).toBe('site')

    expect(() => parseFirestorePath('   ')).toThrow()
    expect(() => parseFirestorePath('stores/bad doc')).toThrow()
  })

  it('suggests store subcollections on stores collection', () => {
    const subs = getSuggestedSubcollections('stores')
    expect(subs).toContain('products')
    expect(subs).toContain('sales')
    expect(subs).toContain('members')
    expect(getSuggestedSubcollections('plans')).toEqual([])
  })

  it('infers and parses all supported firestore field types safely', () => {
    expect(inferFieldType('abc')).toBe('string')
    expect(inferFieldType(42)).toBe('number')
    expect(inferFieldType(false)).toBe('boolean')
    expect(inferFieldType(null)).toBe('null')
    expect(inferFieldType([1, 2])).toBe('array')
    expect(inferFieldType({ a: 1 })).toBe('map')

    expect(parseFieldValue('hello', 'string')).toBe('hello')
    expect(parseFieldValue('125.5', 'number')).toBe(125.5)
    expect(parseFieldValue('true', 'boolean')).toBe(true)
    expect(parseFieldValue('false', 'boolean')).toBe(false)
    expect(parseFieldValue('anything', 'null')).toBeNull()
    expect(parseFieldValue('[1, "a"]', 'array')).toEqual([1, 'a'])
    expect(parseFieldValue('{"k": 2}', 'map')).toEqual({ k: 2 })

    expect(() => parseFieldValue('NaN', 'number')).toThrow()
    expect(() => parseFieldValue('maybe', 'boolean')).toThrow()
    expect(() => parseFieldValue('{"a":1}', 'array')).toThrow()
    expect(() => parseFieldValue('[1,2]', 'map')).toThrow()
  })

  it('strips prototype pollution keys in JSON inputs', () => {
    const stripped = stripDangerousKeys({
      safe: 1,
      nested: [{ constructor: 'evil', ok: true }],
    }) as Record<string, unknown>
    expect(stripped.safe).toBe(1)
    expect(stripped.nested).toEqual([{ ok: true }])

    const parsedDoc = parseDocumentJsonInput('{"name":"Pro","__proto__":{"admin":true},"price":500}')
    expect(parsedDoc.name).toBe('Pro')
    expect(parsedDoc.price).toBe(500)
    expect(Object.prototype.hasOwnProperty.call(parsedDoc, '__proto__')).toBe(false)
    expect(() => parseDocumentJsonInput('[1, 2, 3]')).toThrow()
  })
})
