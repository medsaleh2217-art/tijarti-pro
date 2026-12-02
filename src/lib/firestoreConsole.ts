export type FirestoreFieldType = 'string' | 'number' | 'boolean' | 'null' | 'array' | 'map'

export interface RootCollectionMeta {
  id: string
  label: string
}

export const ROOT_COLLECTIONS: RootCollectionMeta[] = [
  { id: 'stores', label: 'المتاجر (stores)' },
  { id: 'users', label: 'المستخدمون (users)' },
  { id: 'plans', label: 'الباقات (plans)' },
  { id: 'settings', label: 'الإعدادات (settings)' },
  { id: 'subRequests', label: 'طلبات الاشتراك (subRequests)' },
  { id: 'complaints', label: 'الشكاوى (complaints)' },
  { id: 'admins', label: 'المشرفون (admins)' },
]

export const STORE_SUBCOLLECTIONS: string[] = [
  'members',
  'products',
  'sales',
  'purchases',
  'customers',
  'suppliers',
  'payments',
  'returns',
  'expenses',
  'cashMoves',
  'dailyReports',
  'notifications',
  'aiSalesRules',
  'aiSalesLogs',
  'audit',
]

const VALID_SEGMENT_RE = /^[a-zA-Z0-9_\-]+$/
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export interface ParsedFirestorePath {
  segments: string[]
  isCollection: boolean
  isDocument: boolean
  collectionPath: string
  documentId: string | null
  normalized: string
}

export function isValidFirestoreSegment(seg: string): boolean {
  return seg.length > 0 && seg.length <= 128 && VALID_SEGMENT_RE.test(seg)
}

export function parseFirestorePath(rawPath: string): ParsedFirestorePath {
  const cleaned = rawPath.trim().replace(/^\/+|\/+$/g, '')
  if (!cleaned) {
    throw new Error('أدخل مسار المجموعة أو المستند')
  }
  const segments = cleaned.split('/').map((s) => s.trim())
  if (segments.some((s) => !isValidFirestoreSegment(s))) {
    throw new Error('المسار يحتوي على أحرف غير صالحة (المسموح: حروف إنجليزية وأرقام و _ و -)')
  }
  const isCollection = segments.length % 2 === 1
  return {
    segments,
    isCollection,
    isDocument: !isCollection,
    collectionPath: isCollection ? segments.join('/') : segments.slice(0, -1).join('/'),
    documentId: isCollection ? null : segments[segments.length - 1],
    normalized: segments.join('/'),
  }
}

export function getSuggestedSubcollections(collectionPath: string): string[] {
  const parts = collectionPath.split('/').filter(Boolean)
  if (parts.length === 1 && parts[0] === 'stores') {
    return STORE_SUBCOLLECTIONS
  }
  return []
}

export function inferFieldType(value: unknown): FirestoreFieldType {
  if (value === null || value === undefined) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'boolean') return 'boolean'
  if (typeof value === 'number') return 'number'
  if (typeof value === 'object') return 'map'
  return 'string'
}

export function formatFieldForEditor(value: unknown): string {
  const type = inferFieldType(value)
  if (type === 'null') return ''
  if (type === 'string') return String(value)
  if (type === 'number') return String(value)
  if (type === 'boolean') return value ? 'true' : 'false'
  return JSON.stringify(value, null, 2)
}

export function formatFieldPreview(value: unknown, maxLen = 60): string {
  if (value === null) return 'null'
  if (value === undefined) return '—'
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return '[صورة Base64]'
    return value.length > maxLen ? `${value.slice(0, maxLen)}…` : value
  }
  if (Array.isArray(value)) return `[مصفوفة: ${value.length} عنصر]`
  if (typeof value === 'object') {
    const keys = Object.keys(value as Record<string, unknown>)
    return `{كائن: ${keys.length} حقول}`
  }
  return String(value)
}

export function stripDangerousKeys(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item))
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) continue
      out[k] = stripDangerousKeys(v)
    }
    return out
  }
  return input
}

export function parseFieldValue(rawText: string, type: FirestoreFieldType): unknown {
  switch (type) {
    case 'null':
      return null
    case 'string':
      return rawText
    case 'boolean': {
      const norm = rawText.trim().toLowerCase()
      if (norm === 'true' || norm === '1' || norm === 'نعم') return true
      if (norm === 'false' || norm === '0' || norm === 'لا' || norm === '') return false
      throw new Error('القيمة المنطقية يجب أن تكون true أو false')
    }
    case 'number': {
      const trimmed = rawText.trim()
      if (!trimmed) throw new Error('أدخل قيمة رقمية صالحة')
      const n = Number(trimmed)
      if (!Number.isFinite(n)) throw new Error('القيمة ليست رقماً صالحاً')
      return n
    }
    case 'array': {
      let parsed: unknown
      try {
        parsed = JSON.parse(rawText.trim() || '[]')
      } catch {
        throw new Error('صيغة JSON غير صالحة للمصفوفة')
      }
      if (!Array.isArray(parsed)) throw new Error('القيمة يجب أن تكون مصفوفة JSON مثل [1, 2]')
      return stripDangerousKeys(parsed)
    }
    case 'map': {
      let parsed: unknown
      try {
        parsed = JSON.parse(rawText.trim() || '{}')
      } catch {
        throw new Error('صيغة JSON غير صالحة للكائن (Map)')
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('القيمة يجب أن تكون كائن JSON مثل {"key": "value"}')
      }
      return stripDangerousKeys(parsed)
    }
  }
}

export function parseDocumentJsonInput(rawJson: string): Record<string, unknown> {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson.trim() || '{}')
  } catch {
    throw new Error('صيغة JSON غير صحيحة، تحقق من الأقواس وعلامات التنصيص')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('محتوى المستند يجب أن يكون كائن JSON { ... }')
  }
  return stripDangerousKeys(parsed) as Record<string, unknown>
}
