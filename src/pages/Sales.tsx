import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Minus, Plus, ShoppingCart, Trash2, Zap, List } from 'lucide-react'
import { authError, useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { createSale } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatMoney, formatNum } from '../lib/format'
import type { Party, Product, Sale, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Badge, Empty, Field, NumInput, PageHead, SearchBox, Spinner, Tabs, useToast } from '../components/ui'

interface Line { productId: string; qty: number; price: number }

export default function Sales() {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const { data: products, loading } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<Line[]>([])
  const [discount, setDiscount] = useState(0)
  const [method, setMethod] = useState<'cash' | 'credit' | 'partial'>('cash')
  const [paid, setPaid] = useState(0)
  const [customerId, setCustomerId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [saveCustomer, setSaveCustomer] = useState(true)
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)
  const [mode, setMode] = useState<'pos' | 'list'>('pos')
  const [tab, setTab] = useState(false)

  function selectCustomer(id: string) {
    setCustomerId(id)
    const c = customers.find((x) => x.id === id)
    if (c) {
      setCustomerName(c.name)
      setCustomerPhone(c.phone ?? '')
      setCustomerAddress(c.address ?? '')
    } else {
      setCustomerName('')
      setCustomerPhone('')
      setCustomerAddress('')
    }
  }

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const subtotal = r2(cart.reduce((a, l) => a + l.qty * l.price, 0))
  const disc = Math.min(Math.max(0, discount), subtotal)
  const total = r2(subtotal - disc)
  const payNow = method === 'cash' ? total : method === 'credit' ? 0 : paid
  const remaining = r2(total - payNow)

  if (!store || !user) return null
  if (loading) return <Spinner />

  const shown = products.filter((p) => {
    const t = q.trim().toLowerCase()
    return !t || [p.name, p.sku, p.barcode].some((x) => x?.toLowerCase() === t || x?.toLowerCase().includes(t))
  })

  function add(p: WithId<Product>) {
    if (p.qty <= 0) return toast('هذا المنتج نفد من المخزون', false)
    setCart((c) => {
      const ex = c.find((l) => l.productId === p.id)
      if (ex) {
        if (ex.qty + 1 > p.qty) { toast(`المتوفر ${p.qty} فقط`, false); return c }
        return c.map((l) => (l.productId === p.id ? { ...l, qty: l.qty + 1 } : l))
      }
      return [...c, { productId: p.id, qty: 1, price: p.sell }]
    })
  }
  const upd = (id: string, patch: Partial<Line>) => setCart((c) => c.map((l) => (l.productId === id ? { ...l, ...patch } : l)))

  // قارئ الباركود: Enter على حقل البحث يضيف المنتج المطابق تماماً
  function onEnter() {
    const t = q.trim().toLowerCase()
    const hit = products.find((p) => p.barcode?.toLowerCase() === t || p.sku?.toLowerCase() === t)
    if (hit) { add(hit); setQ('') }
  }

  async function checkout() {
    if (!store || !user) return
    const name = customerName.trim()
    const phone = customerPhone.trim()
    const address = customerAddress.trim()
    if (!name) {
      toast('أدخل اسم الزبون لإصدار الفاتورة', false)
      return
    }
    setBusy(true)
    try {
      const sale = await createSale(store.id, member?.name ?? user.uid, {
        items: cart, discount: disc, method, paid: payNow,
        customer: {
          ...(customerId ? { id: customerId } : {}),
          name,
          ...(phone ? { phone } : {}),
          ...(address ? { address } : {}),
          saveToCustomers: saveCustomer || method !== 'cash',
        },
      })
      audit(store.id, member?.name ?? user.uid, 'بيع', 'فاتورة', `S-${sale.number} • ${sale.total}`)
      setInvoice({ type: 'sale', doc: sale as WithId<Sale> })
      setCart([]); setDiscount(0); setPaid(0); setMethod('cash')
      setCustomerId(''); setCustomerName(''); setCustomerPhone(''); setCustomerAddress('')
      toast('تمت عملية البيع وتحديث المخزون')
    } catch (e) {
      if ((e as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(e, OperationType.WRITE, `stores/${store.id}/sales`) } catch { /* logged */ }
      }
      toast(authError(e), false)
    } finally { setBusy(false) }
  }

  const cartPanel = (
    <div className="card flex flex-col p-4 lg:sticky lg:top-24">
      <h3 className="mb-3 flex items-center gap-2 font-extrabold text-navy-900"><ShoppingCart size={18} /> السلة</h3>
      {cart.length === 0 ? <Empty text="اختر منتجات لإضافتها" /> : (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {cart.map((l) => {
            const p = byId.get(l.productId)
            return (
              <div key={l.productId} className="rounded-xl border border-slate-100 p-2.5">
                <div className="flex items-center justify-between text-sm font-bold"><span>{p?.name}</span>
                  <button aria-label="حذف" onClick={() => setCart((c) => c.filter((x) => x.productId !== l.productId))} className="text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button></div>
                <div className="mt-2 flex items-center gap-2">
                  <button className="rounded-lg border p-1" onClick={() => upd(l.productId, { qty: Math.max(1, l.qty - 1) })}><Minus size={14} /></button>
                  <input dir="ltr" type="number" min={0} step="any" className="input !w-16 !px-2 !py-1 text-center" value={l.qty} onChange={(e) => { const v = Number(e.target.value); upd(l.productId, { qty: Number.isFinite(v) ? v : 0 }) }} />
                  <button className="rounded-lg border p-1" onClick={() => upd(l.productId, { qty: Math.min(p?.qty ?? 0, l.qty + 1) })}><Plus size={14} /></button>
                  <span className="text-xs text-slate-400">×</span>
                  <input dir="ltr" type="number" min={0} step="any" className="input !w-20 !px-2 !py-1 text-center" value={l.price} onChange={(e) => { const v = Number(e.target.value); upd(l.productId, { price: Number.isFinite(v) ? v : 0 }) }} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
        <Field label="الخصم"><NumInput value={discount} onChange={setDiscount} /></Field>
        <Field label="طريقة الدفع">
          <Tabs value={method} onChange={setMethod} items={[['cash', 'نقداً'], ['credit', 'بالدين'], ['partial', 'جزئي']]} />
        </Field>
        {method === 'partial' && <Field label="المبلغ المدفوع الآن"><NumInput value={paid} onChange={setPaid} /></Field>}
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-xs font-extrabold text-navy-900">بيانات الزبون للفاتورة *</div>
          {customers.length > 0 && (
            <select className="input" aria-label="اختيار زبون مسجل" value={customerId} onChange={(e) => selectCustomer(e.target.value)}>
              <option value="">— زبون جديد / إدخال مباشر —</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` (${c.phone})` : ''}</option>)}
            </select>
          )}
          <Field label="اسم الزبون *">
            <input className="input" placeholder="الاسم الكامل للزبون" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </Field>
          <Field label="رقم الهاتف (اختياري)">
            <input dir="ltr" type="tel" className="input text-start" placeholder="مثال: 22000000" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
          </Field>
          <Field label="العنوان / ملاحظة (اختياري)">
            <input className="input" placeholder="العنوان أو رقم إضافي" value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} />
          </Field>
          {!customerId && method === 'cash' && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={saveCustomer} onChange={(e) => setSaveCustomer(e.target.checked)} />
              حفظ الزبون في سجل الزبائن للمرات القادمة
            </label>
          )}
        </div>
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <div className="flex justify-between"><span>المجموع</span><b>{formatMoney(subtotal, store.currency)}</b></div>
          {disc > 0 && <div className="flex justify-between text-slate-500"><span>الخصم</span><span>- {formatMoney(disc, store.currency)}</span></div>}
          <div className="flex justify-between text-lg font-extrabold text-navy-900"><span>الإجمالي</span><span>{formatMoney(total, store.currency)}</span></div>
          {remaining > 0 && <div className="flex justify-between text-rose-600"><span>المتبقي دين</span><b>{formatMoney(remaining, store.currency)}</b></div>}
        </div>
        <button className="btn-brand w-full !py-3 text-base" disabled={busy || cart.length === 0} onClick={checkout}>{busy ? 'جارٍ التنفيذ…' : 'إتمام البيع'}</button>
      </div>
    </div>
  )

  return (
    <div>
      <PageHead title="المبيعات ونقطة البيع" sub="بيع عدة منتجات في عملية واحدة — يُحدَّث المخزون والصندوق تلقائياً">
        <Link to="/ai-sales" className="btn-ghost whitespace-nowrap">
          <Bot size={17} /> المساعد الذكي
        </Link>
        <Tabs value={mode} onChange={setMode} items={[['pos', 'نقطة البيع'], ['list', 'سجل المبيعات']]} />
      </PageHead>

      {mode === 'list' ? <SalesList onOpen={(s) => setInvoice({ type: 'sale', doc: s })} /> : (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div>
            <div className="mb-3 flex gap-2">
              <div className="flex-1" onKeyDown={(e) => e.key === 'Enter' && onEnter()}><SearchBox value={q} onChange={setQ} placeholder="ابحث أو امسح الباركود ثم Enter" /></div>
              <button className="btn-ghost lg:hidden" onClick={() => setTab(!tab)}>{tab ? <List size={17} /> : <Zap size={17} />}السلة ({cart.length})</button>
            </div>
            <div className={`${tab ? 'hidden' : 'grid'} grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 lg:!grid`}>
              {shown.length === 0 && <div className="card col-span-full"><Empty text={products.length ? 'لا نتائج' : 'أضف منتجات أولاً من صفحة المنتجات'} /></div>}
              {shown.map((p) => (
                <button key={p.id} onClick={() => add(p)} disabled={p.qty <= 0}
                  className="card flex flex-col items-start gap-1 p-3 text-start transition hover:border-brand-500 hover:shadow disabled:opacity-50">
                  {p.image && <img src={p.image} alt="" loading="lazy" className="mb-1 h-16 w-full rounded-lg object-cover" />}
                  <span className="line-clamp-2 text-sm font-bold text-navy-900">{p.name}</span>
                  <span className="font-extrabold text-brand-600">{formatMoney(p.sell, store.currency)}</span>
                  <span className="text-xs text-slate-500">{p.qty <= 0 ? <Badge tone="red">نفد</Badge> : `المتوفر ${formatNum(p.qty)} ${p.unit}`}</span>
                </button>
              ))}
            </div>
            {tab && <div className="lg:hidden">{cartPanel}</div>}
          </div>
          <div className="hidden lg:block">{cartPanel}</div>
        </div>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}

function SalesList({ onOpen }: { onOpen: (s: WithId<Sale>) => void }) {
  const { store } = useAuth()
  const [limitCount, setLimitCount] = useState(50)
  const { data } = useCol<Sale>('sales', { orderField: 'createdAt', limitCount })
  if (!store) return null
  return data.length === 0 ? <div className="card"><Empty text="لا توجد مبيعات بعد" /></div> : (
    <div className="space-y-4">
      <div className="card divide-y divide-slate-100">
        {data.map((s) => (
          <button key={s.id} onClick={() => onOpen(s)} className="flex w-full items-center justify-between p-3 text-start hover:bg-slate-50">
            <div>
              <div className="font-bold" dir="ltr">S-{String(s.number).padStart(4, '0')}</div>
              <div className="text-xs text-slate-500">
                {s.customerName ?? 'زبون نقدي'}{s.customerPhone ? ` · ${s.customerPhone}` : ''} · {new Date(s.createdAt).toLocaleString('ar-MR-u-nu-latn')}
              </div>
            </div>
            <div className="text-end font-extrabold text-navy-900">{formatMoney(s.total, store.currency)}{s.remaining > 0 && <div className="text-xs font-bold text-rose-600">دين {formatMoney(s.remaining, store.currency)}</div>}</div>
          </button>
        ))}
      </div>
      {data.length >= limitCount && (
        <div className="flex justify-center">
          <button type="button" className="btn-ghost" onClick={() => setLimitCount((n) => n + 50)}>
            عرض المزيد
          </button>
        </div>
      )}
    </div>
  )
}
