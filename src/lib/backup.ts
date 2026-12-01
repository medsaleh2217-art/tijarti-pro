export const BACKUP_COLS = [
  'products',
  'customers',
  'suppliers',
  'sales',
  'purchases',
  'payments',
  'returns',
  'expenses',
  'cashMoves',
] as const

export type BackupCollection = (typeof BACKUP_COLS)[number]

export interface BackupOp {
  col: BackupCollection
  id: string
  data: Record<string, unknown>
}

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024
export const MAX_BACKUP_OPS = 25_000
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function stripDangerous(value: unknown, depth = 0): unknown {
  if (depth > 16) {
    throw new Error('بنية ملف النسخة الاحتياطية معقدة جداً أو تالفة')
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerous(item, depth + 1))
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) continue
      out[key] = stripDangerous(val, depth + 1)
    }
    return out
  }
  return value
}

export function parseAndValidateBackup(
  rawText: string,
  options: { maxProducts?: number; existingProductIds?: string[] } = {},
): BackupOp[] {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('ملف النسخة الاحتياطية فارغ')
  }
  if (rawText.length > MAX_BACKUP_BYTES) {
    throw new Error('حجم ملف النسخة الاحتياطية كبير جداً (الحد الأقصى 10MB)')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('تعذر قراءة ملف JSON للنسخة الاحتياطية')
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح')
  }

  const root = parsed as Record<string, unknown>
  if (root.app !== 'tijarti-pro' || !root.collections || typeof root.collections !== 'object' || Array.isArray(root.collections)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو غير متوافق')
  }

  const colsObj = root.collections as Record<string, unknown>
  const ops: BackupOp[] = []
  const incomingProductIds = new Set<string>()

  for (const col of BACKUP_COLS) {
    const rawRows = colsObj[col]
    if (rawRows === undefined) continue
    if (!Array.isArray(rawRows)) {
      throw new Error(`تنسيق مجموعة «${col}» غير صالح في النسخة الاحتياطية`)
    }
    for (const rawRow of rawRows) {
      if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
        throw new Error(`يوجد سجل غير صالح داخل «${col}»`)
      }
      const row = rawRow as Record<string, unknown>
      const id = row.id
      if (typeof id !== 'string' || !VALID_ID_RE.test(id)) {
        throw new Error(`معرّف سجل غير صالح داخل «${col}»`)
      }
      const { id: _dropId, ...rest } = row
      const sanitized = stripDangerous(rest, 0) as Record<string, unknown>
      if (col === 'products') {
        incomingProductIds.add(id)
      }
      ops.push({ col, id, data: sanitized })
      if (ops.length > MAX_BACKUP_OPS) {
        throw new Error('عدد السجلات في النسخة الاحتياطية يتجاوز الحد المسموح')
      }
    }
  }

  if (ops.length === 0) {
    throw new Error('ملف النسخة الاحتياطية لا يحتوي على أي سجلات قابلة للاستعادة')
  }

  const maxProducts = options.maxProducts ?? -1
  if (maxProducts >= 0 && incomingProductIds.size > 0) {
    const merged = new Set<string>(options.existingProductIds ?? [])
    for (const id of incomingProductIds) merged.add(id)
    if (merged.size > maxProducts) {
      throw new Error(`يتجاوز ملف الاستعادة حد المنتجات المسموح في باقتك (${maxProducts} منتج). رقِّ الباقة أو قلّل المنتجات.`)
    }
  }

  return ops
}
