import { addDoc, collection, doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { auth, db } from './firebase'
import { useAuth } from './auth'
import { OperationType, handleFirestoreError } from './firestoreError'
import type { WithId } from './types'

export const sdoc = (sid: string, col: string, id: string) => doc(db, 'stores', sid, col, id)
export const scol = (sid: string, col: string) => collection(db, 'stores', sid, col)

// اشتراك لحظي في مجموعة تخص المتجر الحالي (الأحدث أولاً)
export function useCol<T>(name: string, enabled = true) {
  const { store, user } = useAuth()
  const sid = store?.id
  const uid = user?.uid
  const [data, setData] = useState<WithId<T>[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!sid || !uid || !auth?.currentUser || !enabled) { setData([]); setLoading(false); return }
    setLoading(true)
    return onSnapshot(
      scol(sid, name),
      (s) => {
        const rows = s.docs.map((d) => ({ ...(d.data() as T), id: d.id }))
        rows.sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0))
        setData(rows); setLoading(false)
      },
      (err) => {
        setData([]); setLoading(false)
        if (!auth?.currentUser) return
        try { handleFirestoreError(err, OperationType.LIST, `stores/${sid}/${name}`) } catch { /* logged */ }
      },
    )
  }, [sid, uid, name, enabled])
  return { data, loading }
}

export async function audit(sid: string, who: string, action: string, entity: string, detail: string) {
  try { await addDoc(scol(sid, 'audit'), { who, action, entity, detail, createdAt: Date.now() }) } catch { /* السجل لا يعطل العملية */ }
}

// ضغط صورة إلى Data URL صغير (بدون الحاجة إلى Firebase Storage)
export function imageToDataUrl(file: File, maxDim = 320, quality = 0.7): Promise<string> {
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
      if (out.length > 260000) out = c.toDataURL('image/jpeg', 0.55)
      if (out.length > 280000) return reject(new Error('حجم الصورة كبير جداً، اختر صورة أصغر'))
      resolve(out)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('تعذر قراءة الصورة')) }
    img.src = url
  })
}
