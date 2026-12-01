// محاكاة Firestore في الذاكرة لاختبار منطق العمليات المالية (معاملات، دفعات، increment)
type Ref = { type: 'col' | 'doc'; path: string; id: string }
export const store = new Map<string, Record<string, unknown>>()
let seq = 0
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null))

export const reset = () => { store.clear(); seq = 0 }
export const db = { type: 'db' }
export const collection = (_d: unknown, ...segs: string[]): Ref => ({ type: 'col', path: segs.join('/'), id: segs[segs.length - 1] })
export function doc(a: unknown, ...segs: string[]): Ref {
  const x = a as Ref
  if (x.type === 'col') { const id = segs[0] ?? `auto${++seq}`; return { type: 'doc', path: `${x.path}/${id}`, id } }
  return { type: 'doc', path: segs.join('/'), id: segs[segs.length - 1] }
}
export const increment = (n: number) => ({ __inc: n })

function patch(path: string, p: Record<string, unknown>) {
  const cur = store.get(path)
  if (!cur) throw new Error('NOT_FOUND ' + path)
  for (const [k, v] of Object.entries(p)) {
    const parts = k.split('.')
    let o: Record<string, unknown> = cur
    parts.slice(0, -1).forEach((s) => { o[s] = (o[s] as Record<string, unknown>) ?? {}; o = o[s] as Record<string, unknown> })
    const last = parts[parts.length - 1]
    o[last] = v && typeof v === 'object' && '__inc' in v ? ((o[last] as number) ?? 0) + (v as { __inc: number }).__inc : v
  }
}
const snap = (r: Ref) => ({ ref: r, id: r.id, exists: () => store.has(r.path), data: () => clone(store.get(r.path)) })

export async function runTransaction<T>(_d: unknown, fn: (tx: unknown) => Promise<T>): Promise<T> {
  const writes: (() => void)[] = []
  const tx = {
    get: async (r: Ref) => snap(r),
    set: (r: Ref, d: Record<string, unknown>) => writes.push(() => store.set(r.path, clone(d))),
    update: (r: Ref, p: Record<string, unknown>) => writes.push(() => patch(r.path, p)),
    delete: (r: Ref) => writes.push(() => store.delete(r.path)),
  }
  const out = await fn(tx) // إن رمى خطأ لا تُطبَّق أي كتابة (ذرّية)
  writes.forEach((w) => w())
  return out
}
export function writeBatch() {
  const w: (() => void)[] = []
  return {
    set: (r: Ref, d: Record<string, unknown>) => w.push(() => store.set(r.path, clone(d))),
    update: (r: Ref, p: Record<string, unknown>) => w.push(() => patch(r.path, p)),
    delete: (r: Ref) => w.push(() => store.delete(r.path)),
    commit: async () => w.forEach((f) => f()),
  }
}
export const addDoc = async (c: Ref, d: Record<string, unknown>) => { const r = doc(c); store.set(r.path, clone(d)); return r }
export const deleteDoc = async (r: Ref) => { store.delete(r.path) }
export const get = (path: string) => store.get(path) as Record<string, any> // eslint-disable-line
