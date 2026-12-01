import { describe, expect, it } from 'vitest'
import { parseAndValidateBackup } from '../lib/backup'
import {
  buildEmployeeEmail,
  buildEmployeeLoginHandle,
  formatDisplayEmail,
  isVirtualEmployeeEmail,
  resolveLoginEmail,
  storeEmployeeTag,
} from '../lib/employeeId'
import { sanitizeExportFilename, sanitizeSpreadsheetCell } from '../lib/export'

describe('هوية الموظفين المعزولة لكل متجر', () => {
  it('تمنع تعارض أسماء الموظفين بين المتاجر وتُبقي تسجيل الدخول متوافقاً مع الحسابات السابقة', () => {
    const emailA = buildEmployeeEmail('ahmed', 'store_alpha')
    const emailB = buildEmployeeEmail('ahmed', 'store_beta')
    expect(emailA).not.toBe(emailB)
    expect(emailA.endsWith('.tijarti.invalid')).toBe(true)

    const handleA = buildEmployeeLoginHandle('Ahmed', 'store_alpha')
    expect(handleA).toBe(`ahmed@${storeEmployeeTag('store_alpha')}`)
    expect(resolveLoginEmail(handleA)).toBe(emailA)
    expect(resolveLoginEmail('legacy_user')).toBe('legacy_user@tijarti.app')
    expect(resolveLoginEmail('owner@gmail.com')).toBe('owner@gmail.com')

    expect(formatDisplayEmail(emailA)).toBe(handleA)
    expect(formatDisplayEmail('legacy_user@tijarti.app')).toBe('legacy_user')
    expect(formatDisplayEmail('owner@gmail.com')).toBe('owner@gmail.com')

    expect(isVirtualEmployeeEmail('legacy_user')).toBe(true)
    expect(isVirtualEmployeeEmail(handleA)).toBe(true)
    expect(isVirtualEmployeeEmail('owner@gmail.com')).toBe(false)
  })
})

describe('التحقق من ملفات النسخ الاحتياطي والاستعادة', () => {
  it('ينظف المفاتيح الخطرة ويرفض المعرّفات غير الصالحة وتجاوز حد المنتجات', () => {
    const rawWithProto = JSON.stringify({
      app: 'tijarti-pro',
      collections: {
        products: [
          JSON.parse('{"id":"p1","name":"شاي","__proto__":{"polluted":true},"createdAt":1000}'),
        ],
      },
    })
    const ops = parseAndValidateBackup(rawWithProto, { maxProducts: 10, existingProductIds: [] })
    expect(ops).toHaveLength(1)
    expect(Object.prototype.hasOwnProperty.call(ops[0].data, '__proto__')).toBe(false)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({ app: 'tijarti-pro', collections: { products: [{ id: '../hack', name: 'x' }] } }),
      ),
    ).toThrow()

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({
          app: 'tijarti-pro',
          collections: {
            products: Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, name: `n${i}` })),
          },
        }),
        { maxProducts: 10, existingProductIds: [] },
      ),
    ).toThrow()
  })
})

describe('تطهير التصدير للجداول وأسماء الملفات', () => {
  it('يُحيّد صيغ الحقن في الخلايا دون إفساد الأرقام العادية وينظف أسماء الملفات', () => {
    expect(sanitizeSpreadsheetCell('=CMD("calc")')).toBe('\'=CMD("calc")')
    expect(sanitizeSpreadsheetCell('+1+1')).toBe('\'+1+1')
    expect(sanitizeSpreadsheetCell('@SUM(A1:A2)')).toBe('\'@SUM(A1:A2)')
    expect(sanitizeSpreadsheetCell('\t=1+1')).toBe('\'\t=1+1')
    expect(sanitizeSpreadsheetCell('-150')).toBe('-150')
    expect(sanitizeSpreadsheetCell(420)).toBe(420)

    expect(sanitizeExportFilename('../تقرير:مبيعات?.xlsx')).toBe('تقرير-مبيعات-.xlsx')
  })
})
