import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { addDoc, deleteDoc, setDoc } from 'firebase/firestore'
import { Plus, Pencil, Trash2, ImageIcon, AlertTriangle } from 'lucide-react'
import { authError, useAuth } from '../lib/auth'
import { audit, imageToDataUrl, scol, sdoc, useCol } from '../lib/db'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { effectiveMinStock, isProductLowStock } from '../lib/alerts'
import { WRITE_PRODUCTS } from '../lib/perms'
import { stockAlerts } from '../lib/calc'
import { formatMoney, formatNum } from '../lib/format'
import type { Product, WithId } from '../lib/types'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Table, useToast } from '../components/ui'

const UNITS = ['قطعة', 'كغ', 'غ', 'لتر', 'علبة', 'كرتون', 'كيس', 'متر']
const blank = (): Omit<Product, 'createdAt'> => ({ name: '', sku: '', barcode: '', category: '', unit: 'قطعة', buy: 0, sell: 0, qty: 0, min: 0, expiry: '', image: '' })

export default function Products() {
  const { store, role, plan, can, user, member } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const [fetchLimit, setFetchLimit] = useState<number | undefined>(100)
  const [visibleCount, setVisibleCount] = useState(40)
  const { data, loading } = useCol<Product>('products', fetchLimit ? { orderField: 'createdAt', limitCount: fetchLimit } : true)
  const canWrite = !!role && WRITE_PRODUCTS.includes(role)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const initialStock = searchParams.get('stock')
  const [stock, setStock] = useState<'' | 'low' | 'out' | 'ok' | 'alert'>(
    initialStock === 'low' || initialStock === 'out' || initialStock === 'ok' || initialStock === 'alert' ? initialStock : '',
  )
  const [minP, setMinP] = useState(0)
  const [maxP, setMaxP] = useState(0)
  const [edit, setEdit] = useState<{ id?: string; f: ReturnType<typeof blank> } | null>(null)
  const [del, setDel] = useState<WithId<Product> | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const s = searchParams.get('stock')
    if (s === 'low' || s === 'out' || s === 'ok' || s === 'alert') setStock(s)
  }, [searchParams])

  // عند استخدام البحث أو التصفية نحمّل كامل الكتالوج لضمان شمولية النتائج
  useEffect(() => {
    if ((q.trim() || cat || stock || minP || maxP) && fetchLimit !== undefined && data.length >= fetchLimit) {
      setFetchLimit(undefined)
    }
  }, [q, cat, stock, minP, maxP, fetchLimit, data.length])

  const cats = useMemo(() => [...new Set(data.map((p) => p.category).filter(Boolean))] as string[], [data])
  const alerts = stockAlerts(data)
  const rows = data.filter((p) => {
    const t = q.trim().toLowerCase()
    if (t && ![p.name, p.sku, p.barcode].some((x) => x?.toLowerCase().includes(t))) return false
    if (cat && p.category !== cat) return false
    const threshold = effectiveMinStock(p, store)
    if (stock === 'out' && p.qty > 0) return false
    if (stock === 'low' && !(p.qty > 0 && p.qty <= threshold)) return false
    if (stock === 'alert' && !isProductLowStock(p, store)) return false
    if (stock === 'ok' && isProductLowStock(p, store)) return false
    if (minP && p.sell < minP) return false
    if (maxP && p.sell > maxP) return false
    return true
  })

  if (!store) return null
  if (loading) return <Spinner />
  const limit = plan.maxProducts
  const reached = limit >= 0 && data.length >= limit

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!edit || !store || !user) return
    const f = edit.f
    if (!f.name.trim()) return toast('اسم المنتج مطلوب', false)
    if (f.buy < 0 || f.sell < 0 || f.qty < 0 || f.min < 0) return toast('القيم لا يمكن أن تكون سالبة', false)
    if (f.sku && data.some((p) => p.sku === f.sku && p.id !== edit.id)) return toast('رمز SKU مستخدم لمنتج آخر', false)
    if (!edit.id && reached) return toast(`وصلت للحد الأقصى لباقتك (${limit} منتج). رقِّ الباقة للمزيد.`, false)
    setBusy(true)
    try {
      const { id: _dropId, createdAt: _dropCreatedAt, demo: _dropDemo, ...fields } = f as typeof f & { id?: string; createdAt?: number; demo?: boolean }
      const clean = Object.fromEntries(Object.entries({ ...fields, name: fields.name.trim() }).filter(([, v]) => v !== '' && v !== undefined))
      if (edit.id) {
        const old = data.find((p) => p.id === edit.id)!
        await setDoc(sdoc(store.id, 'products', edit.id), { ...clean, createdAt: old.createdAt, ...(old.demo ? { demo: true } : {}) })
        audit(store.id, member?.name ?? user.uid, 'تعديل', 'منتج', f.name)
      } else {
        await addDoc(scol(store.id, 'products'), { ...clean, createdAt: Date.now() })
        audit(store.id, member?.name ?? user.uid, 'إضافة', 'منتج', f.name)
      }
      toast('تم حفظ المنتج'); setEdit(null)
    } catch (err) {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(err, edit.id ? OperationType.UPDATE : OperationType.CREATE, `stores/${store.id}/products${edit.id ? '/' + edit.id : ''}`) } catch { /* logged */ }
      }
      toast(authError(err), false)
    } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store || !user) return
    try {
      await deleteDoc(sdoc(store.id, 'products', del.id))
      audit(store.id, member?.name ?? user.uid, 'حذف', 'منتج', del.name)
      toast('تم حذف المنتج')
    } catch (err) {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(err, OperationType.DELETE, `stores/${store.id}/products/${del.id}`) } catch { /* logged */ }
      }
      toast(authError(err), false)
    }
    setDel(null)
  }

  async function pickImage(file?: File) {
    if (!file || !edit) return
    try { setEdit({ ...edit, f: { ...edit.f, image: await imageToDataUrl(file) } }) } catch { toast('تعذر قراءة الصورة', false) }
  }

  const set = <K extends keyof ReturnType<typeof blank>>(k: K, v: ReturnType<typeof blank>[K]) => edit && setEdit({ ...edit, f: { ...edit.f, [k]: v } })
  const stockValue = data.reduce((a, p) => a + Math.max(0, p.qty) * p.buy, 0)

  return (
    <div>
      <PageHead title="المنتجات والمخزون" sub={`${data.length} منتج · قيمة المخزون ${formatMoney(stockValue, store.currency)}${limit >= 0 ? ` · الحد الأقصى ${limit}` : ' · غير محدود'}`}>
        {canWrite && (
          <button
            className="btn-brand"
            onClick={() => {
              if (reached) {
                toast(`وصلت للحد الأقصى لباقتك (${limit} منتج). رقِّ الباقة لإضافة المزيد.`, false)
                return
              }
              setEdit({ f: blank() })
            }}
          >
            <Plus size={18} /> منتج جديد
          </button>
        )}
      </PageHead>

      {reached && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
          <div className="font-semibold">
            وصل متجرك للحد الأقصى للمنتجات في باقة <b>{plan.name}</b> ({data.length} / {limit}).
          </div>
          {can('subscription') && (
            <Link to="/subscription" className="btn-brand !py-1.5 text-xs">
              ترقية الباقة
            </Link>
          )}
        </div>
      )}

      {(alerts.out.length > 0 || alerts.low.length > 0 || alerts.expiring.length > 0) && (
        <div className="mb-4 flex flex-wrap gap-2">
          {alerts.out.length > 0 && <button onClick={() => setStock('out')}><Badge tone="red"><AlertTriangle className="me-1 inline" size={12} />نفد: {alerts.out.length}</Badge></button>}
          {alerts.low.length > 0 && <button onClick={() => setStock('low')}><Badge tone="amber">قارب على النفاد: {alerts.low.length}</Badge></button>}
          {alerts.expiring.length > 0 && <Badge tone="amber">صلاحية قريبة/منتهية: {alerts.expiring.length}</Badge>}
        </div>
      )}

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><SearchBox value={q} onChange={setQ} placeholder="بحث بالاسم أو SKU أو الباركود" /></div>
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">كل التصنيفات</option>{cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={stock} onChange={(e) => setStock(e.target.value as typeof stock)}>
          <option value="">كل الكميات</option><option value="ok">متوفر</option><option value="alert">وصل للحد الأدنى / نفد</option><option value="low">قارب على النفاد</option><option value="out">نفد</option>
        </select>
        <div className="flex gap-2">
          <NumInput value={minP} onChange={setMinP} placeholder="سعر من" /><NumInput value={maxP} onChange={setMaxP} placeholder="إلى" />
        </div>
      </div>

      {rows.length === 0 ? <div className="card"><Empty text={data.length ? 'لا نتائج مطابقة' : 'لم تضف أي منتج بعد'} /></div> : (
        <>
          <Table head={['المنتج', 'التصنيف', 'سعر الشراء', 'سعر البيع', 'الكمية', 'الحالة', '']}>
            {rows.slice(0, visibleCount).map((p) => {
              const threshold = effectiveMinStock(p, store)
              const st = p.qty <= 0 ? <Badge tone="red">نفد</Badge> : (threshold > 0 && p.qty <= threshold) ? <Badge tone="amber">منخفض</Badge> : <Badge tone="green">متوفر</Badge>
              const exp = p.expiry && new Date(p.expiry).getTime() < Date.now()
              return (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.image ? <img src={p.image} alt="" loading="lazy" className="h-10 w-10 rounded-lg object-cover" /> : <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-400"><ImageIcon size={18} /></div>}
                      <div>
                        <div className="font-bold text-navy-900">{p.name} {p.demo && <Badge>تجريبي</Badge>}</div>
                        <div className="text-xs text-slate-500" dir="ltr">{[p.sku, p.barcode].filter(Boolean).join(' · ')}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{p.category || '—'}</td>
                  <td className="px-4 py-3">{formatNum(p.buy)}</td>
                  <td className="px-4 py-3 font-bold">{formatNum(p.sell)}</td>
                  <td className="px-4 py-3">{formatNum(p.qty)} {p.unit}</td>
                  <td className="px-4 py-3">{st} {exp && <Badge tone="red">منتهي</Badge>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-end">
                    {canWrite && (
                      <>
                        <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: p.id, f: { ...blank(), ...p } })}><Pencil size={17} /></button>
                        <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(p)}><Trash2 size={17} /></button>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </Table>
          {(rows.length > visibleCount || (fetchLimit !== undefined && data.length >= fetchLimit)) && (
            <div className="mt-4 flex justify-center gap-2">
              {rows.length > visibleCount && (
                <button type="button" className="btn-ghost" onClick={() => setVisibleCount((n) => n + 40)}>
                  عرض المزيد ({rows.length - visibleCount} متبقٍ)
                </button>
              )}
              {fetchLimit !== undefined && data.length >= fetchLimit && (
                <button type="button" className="btn-ghost" onClick={() => { setFetchLimit((n) => (n ?? 100) + 100); setVisibleCount((n) => n + 100) }}>
                  تحميل المزيد من القائمة
                </button>
              )}
            </div>
          )}
        </>
      )}

      {edit && (
        <Modal title={edit.id ? 'تعديل منتج' : 'منتج جديد'} onClose={() => setEdit(null)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="اسم المنتج *"><input className="input" required value={edit.f.name} onChange={(e) => set('name', e.target.value)} /></Field></div>
            <Field label="رمز المنتج SKU"><input dir="ltr" className="input text-start" value={edit.f.sku} onChange={(e) => set('sku', e.target.value)} /></Field>
            <Field label="الباركود"><input dir="ltr" className="input text-start" value={edit.f.barcode} onChange={(e) => set('barcode', e.target.value)} /></Field>
            <Field label="التصنيف"><input className="input" list="cats" value={edit.f.category} onChange={(e) => set('category', e.target.value)} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="وحدة القياس"><select className="input" value={edit.f.unit} onChange={(e) => set('unit', e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
            <Field label="سعر الشراء"><NumInput value={edit.f.buy} onChange={(v) => set('buy', v)} /></Field>
            <Field label="سعر البيع"><NumInput value={edit.f.sell} onChange={(v) => set('sell', v)} /></Field>
            <Field label="الكمية المتوفرة"><NumInput value={edit.f.qty} onChange={(v) => set('qty', v)} /></Field>
            <Field label="الحد الأدنى للمخزون" hint="يُرسل تنبيه تلقائي للمدير عند وصول الكمية لهذا الحد أو أقل"><NumInput value={edit.f.min} onChange={(v) => set('min', v)} /></Field>
            <Field label="تاريخ انتهاء الصلاحية (اختياري)"><input type="date" dir="ltr" className="input text-start" value={edit.f.expiry} onChange={(e) => set('expiry', e.target.value)} /></Field>
            <Field label="صورة المنتج">
              <div className="flex items-center gap-3">
                {edit.f.image && <img src={edit.f.image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                <input type="file" accept="image/*" className="text-sm" onChange={(e) => pickImage(e.target.files?.[0])} />
              </div>
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button>
              <button className="btn-brand" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>
            </div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف المنتج «${del.name}» نهائياً؟`} onYes={remove} onNo={() => setDel(null)} />}
    </div>
  )
}
