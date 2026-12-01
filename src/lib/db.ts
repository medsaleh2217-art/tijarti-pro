import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryConstraint,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { auth, db } from './firebase'
import { useAuth } from './auth'
import { OperationType, handleFirestoreError } from './firestoreError'
import type { WithId } from './types'

export const sdoc = (sid: string, col: string, id: string) => doc(db, 'stores', sid, col, id)
export const scol = (sid: string, col: string) => collection(db, 'stores', sid, col)

export interface UseColOptions {
  enabled?: boolean
  sinceMs?: number
  untilMs?: number
  sinceDate?: string
  untilDate?: string
  dateField?: string
  orderField?: string
  orderDir?: 'asc' | 'desc'
  limitCount?: number
}

function normalizeColOptions(optionsOrEnabled: boolean | UseColOptions): UseColOptions {
  if (typeof optionsOrEnabled === 'boolean') {
    return { enabled: optionsOrEnabled }
  }
  return { enabled: true, ...optionsOrEnabled }
}

function buildColConstraints(opts: UseColOptions): QueryConstraint[] {
  const constraints: QueryConstraint[] = []
  const msField = opts.dateField ?? 'createdAt'
  const strField = opts.dateField ?? 'date'

  if (typeof opts.sinceMs === 'number' && Number.isFinite(opts.sinceMs)) {
    constraints.push(where(msField, '>=', opts.sinceMs))
  }
  if (typeof opts.untilMs === 'number' && Number.isFinite(opts.untilMs)) {
    constraints.push(where(msField, '<=', opts.untilMs))
  }
  if (typeof opts.sinceDate === 'string' && opts.sinceDate) {
    constraints.push(where(strField, '>=', opts.sinceDate))
  }
  if (typeof opts.untilDate === 'string' && opts.untilDate) {
    constraints.push(where(strField, '<=', opts.untilDate))
  }
  if (opts.orderField) {
    constraints.push(orderBy(opts.orderField, opts.orderDir ?? 'desc'))
  }
  if (typeof opts.limitCount === 'number' && opts.limitCount > 0) {
    constraints.push(limit(Math.trunc(opts.limitCount)))
  }
  return constraints
}

// اشتراك لحظي في مجموعة تخص المتجر الحالي مع دعم التصفية الزمنية والترقيم
export function useCol<T>(name: string, optionsOrEnabled: boolean | UseColOptions = true) {
  const { store, user } = useAuth()
  const sid = store?.id
  const uid = user?.uid
  const opts = normalizeColOptions(optionsOrEnabled)
  const {
    enabled = true,
    sinceMs,
    untilMs,
    sinceDate,
    untilDate,
    dateField,
    orderField,
    orderDir,
    limitCount,
  } = opts
  const [data, setData] = useState<WithId<T>[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!sid || !uid || !auth?.currentUser || !enabled) {
      setData([])
      setLoading(false)
      return
    }
    setLoading(true)
    const constraints = buildColConstraints({
      sinceMs,
      untilMs,
      sinceDate,
      untilDate,
      dateField,
      orderField,
      orderDir,
      limitCount,
    })
    const q = constraints.length ? query(scol(sid, name), ...constraints) : scol(sid, name)
    return onSnapshot(
      q,
      (s) => {
        const rows = s.docs.map((d) => ({ ...(d.data() as T), id: d.id }))
        rows.sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0))
        setData(rows)
        setLoading(false)
      },
      (err) => {
        setData([])
        setLoading(false)
        if (!auth?.currentUser) return
        try { handleFirestoreError(err, OperationType.LIST, `stores/${sid}/${name}`) } catch { /* logged */ }
      },
    )
  }, [sid, uid, name, enabled, sinceMs, untilMs, sinceDate, untilDate, dateField, orderField, orderDir, limitCount])

  return { data, loading }
}

export async function fetchColOnce<T>(sid: string, name: string, opts: Omit<UseColOptions, 'enabled'> = {}): Promise<WithId<T>[]> {
  const constraints = buildColConstraints(opts)
  const q = constraints.length ? query(scol(sid, name), ...constraints) : scol(sid, name)
  const snap = await getDocs(q)
  const rows = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }))
  rows.sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0))
  return rows
}

export async function audit(sid: string, who: string, action: string, entity: string, detail: string) {
  try { await addDoc(scol(sid, 'audit'), { who, action, entity, detail, createdAt: Date.now() }) } catch { /* السجل لا يعطل العملية */ }
}

// ضغط صورة إلى Data URL صغير (بدون الحاجة إلى Firebase Storage)
export function imageToDataUrl(file: File, maxDim = 160, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, maxDim / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * k))
      c.height = Math.max(1, Math.round(img.height * k))
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      let out = c.toDataURL('image/jpeg', quality)
      if (out.length > 260000) out = c.toDataURL('image/jpeg', 0.45)
      if (out.length > 280000) return reject(new Error('حجم الصورة كبير جداً، اختر صورة أصغر'))
      resolve(out)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذر قراءة الصورة')) }
    img.src = url
  })
}
