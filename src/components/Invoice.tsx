import { Download, Phone, Printer, Share2, User } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useCol } from '../lib/db'
import { downloadPdf } from '../lib/export'
import { formatDateTime, formatMoney, formatNum, pad } from '../lib/format'
import type { Party, Payment, Purchase, Sale, WithId } from '../lib/types'
import { Modal, useToast } from './ui'

export type InvoiceDoc =
  | { type: 'sale'; doc: WithId<Sale> }
  | { type: 'purchase'; doc: WithId<Purchase> }
  | { type: 'payment'; doc: WithId<Payment> }

export const invoiceNumber = (d: InvoiceDoc) =>
  d.type === 'sale' ? `S-${pad(d.doc.number)}` : d.type === 'purchase' ? `P-${pad(d.doc.number)}` : `R-${pad(d.doc.number)}`

export default function Invoice({ inv, onClose }: { inv: InvoiceDoc; onClose: () => void }) {
  const { store, plan } = useAuth()
  const toast = useToast()
  const needCustomer = inv.type === 'sale' || (inv.type === 'payment' && inv.doc.kind === 'customer')
  const needSupplier = inv.type === 'purchase' || (inv.type === 'payment' && inv.doc.kind === 'supplier')
  const { data: customers } = useCol<Party>('customers', Boolean(store && needCustomer))
  const { data: suppliers } = useCol<Party>('suppliers', Boolean(store && needSupplier))
  if (!store) return null

  const cur = store.currency
  const no = invoiceNumber(inv)
  const title = inv.type === 'sale' ? 'فاتورة بيع' : inv.type === 'purchase' ? 'فاتورة شراء' : inv.doc.kind === 'customer' ? 'إيصال تسديد دين زبون' : 'إيصال تسديد دين مورد'
  const advanced = plan.features.advancedInvoices

  const linkedParty = inv.type === 'sale'
    ? customers.find((c) => c.id === inv.doc.customerId)
    : inv.type === 'purchase'
      ? suppliers.find((s) => s.id === inv.doc.supplierId)
      : (inv.doc.kind === 'customer' ? customers : suppliers).find((p) => p.id === inv.doc.partyId)

  const partyLabel = inv.type === 'purchase' || (inv.type === 'payment' && inv.doc.kind === 'supplier') ? 'المورد' : 'الزبون'
  const partyName = inv.type === 'sale'
    ? (inv.doc.customerName || linkedParty?.name || 'زبون نقدي')
    : inv.type === 'purchase'
      ? (inv.doc.supplierName || linkedParty?.name || '—')
      : (inv.doc.partyName || linkedParty?.name || '—')
  const partyPhone = inv.type === 'sale'
    ? (inv.doc.customerPhone || linkedParty?.phone || '')
    : inv.type === 'purchase'
      ? (inv.doc.supplierPhone || linkedParty?.phone || '')
      : (inv.doc.partyPhone || linkedParty?.phone || '')
  const partyAddress = inv.type === 'sale'
    ? (inv.doc.customerAddress || linkedParty?.address || '')
    : inv.type === 'purchase'
      ? (inv.doc.supplierAddress || linkedParty?.address || '')
      : (inv.doc.partyAddress || linkedParty?.address || '')

  async function share() {
    const contactLine = `${partyLabel}: ${partyName}${partyPhone ? ` (${partyPhone})` : ''}`
    const text = `${title} ${no} — ${store!.name}\n${contactLine}\n` + (inv.type === 'payment' ? `المبلغ: ${formatMoney(inv.doc.amount, cur)}` : `الإجمالي: ${formatMoney(inv.doc.total, cur)}\nالمدفوع: ${formatMoney(inv.doc.paid, cur)}\nالمتبقي: ${formatMoney(inv.doc.remaining, cur)}`)
    try {
      if (navigator.share) await navigator.share({ title: `${title} ${no}`, text })
      else { await navigator.clipboard.writeText(text); toast('تم نسخ ملخص الفاتورة') }
    } catch { /* ألغى المستخدم */ }
  }

  return (
    <Modal title={`${title} ${no}`} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <button className="btn-primary" onClick={() => window.print()}><Printer size={17} /> طباعة</button>
        <button className="btn-brand" onClick={() => downloadPdf('invoice-print', `${no}`)}><Download size={17} /> تنزيل PDF</button>
        <button className="btn-ghost" onClick={share}><Share2 size={17} /> مشاركة</button>
      </div>

      <div id="invoice-print" className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            {store.logo ? <img src={store.logo} alt={store.name} className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-0.5" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-navy-900 text-xl font-extrabold text-white">{store.name.slice(0, 1)}</div>}
            <div>
              <div className="text-lg font-extrabold text-navy-900">{store.name}</div>
              <div className="text-xs text-slate-500">{[store.phone, store.address].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
          <div className="text-end">
            <div className="font-extrabold text-brand-600">{title}</div>
            <div className="text-sm" dir="ltr">{no}</div>
            <div className="text-xs text-slate-500">{formatDateTime(inv.doc.createdAt)}</div>
          </div>
        </div>

        <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-600"><User size={14} className="text-navy-700" /> {partyLabel}:</span>
              <b className="text-navy-900">{partyName}</b>
            </div>
            {(partyPhone || partyAddress) && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                {partyPhone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone size={12} className="text-brand-600" /> الهاتف: <b dir="ltr">{partyPhone}</b>
                  </span>
                )}
                {partyAddress && <span>العنوان: <b>{partyAddress}</b></span>}
              </div>
            )}
          </div>
          {inv.doc.by && <div className="text-xs text-slate-500">بواسطة: {inv.doc.by}</div>}
        </div>

        {inv.type !== 'payment' ? (
          <table className="w-full text-sm">
            <thead><tr className="bg-slate-50 text-slate-600"><th className="p-2 text-start">المنتج</th><th className="p-2 text-start">الكمية</th><th className="p-2 text-start">السعر</th><th className="p-2 text-start">المجموع</th></tr></thead>
            <tbody>
              {inv.doc.items.map((i, k) => (
                <tr key={k} className="border-b border-slate-100">
                  <td className="p-2">{i.name}</td><td className="p-2">{formatNum(i.qty)}</td><td className="p-2">{formatNum(i.price)}</td><td className="p-2">{formatNum(i.qty * i.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="rounded-xl bg-slate-50 p-4 text-sm">{inv.doc.type === 'debt' ? 'دين مسجَّل' : 'مبلغ مسدَّد'}: <b>{formatMoney(inv.doc.amount, cur)}</b>{inv.doc.note && <div className="mt-1 text-slate-500">{inv.doc.note}</div>}</div>
        )}

        <div className="mt-4 ms-auto w-full max-w-xs space-y-1 text-sm">
          {inv.type === 'sale' && (
            <>
              <Row l="المجموع" v={formatMoney(inv.doc.subtotal, cur)} />
              {inv.doc.discount > 0 && <Row l="الخصم" v={`- ${formatMoney(inv.doc.discount, cur)}`} />}
              {(inv.doc.returnedTotal ?? 0) > 0 && <Row l="مرتجعات" v={`- ${formatMoney(inv.doc.returnedTotal!, cur)}`} />}
            </>
          )}
          {inv.type === 'payment' ? (
            <>
              <Row l="المبلغ" v={formatMoney(inv.doc.amount, cur)} bold />
              <Row l="الرصيد المتبقي بعد العملية" v={formatMoney(inv.doc.balanceAfter, cur)} />
            </>
          ) : (
            <>
              <Row l="الإجمالي النهائي" v={formatMoney(inv.doc.total, cur)} bold />
              <Row l="المدفوع" v={formatMoney(inv.doc.paid, cur)} />
              <Row l="المتبقي" v={formatMoney(inv.doc.remaining, cur)} />
            </>
          )}
        </div>
        {advanced && <div className="mt-6 border-t border-dashed border-slate-300 pt-3 text-center text-xs text-slate-500">شكراً لتعاملكم معنا — {store.name}</div>}
        {!advanced && <div className="mt-6 text-center text-[10px] text-slate-400">أُنشئت بواسطة تجارتي برو</div>}
      </div>
    </Modal>
  )
}

function Row({ l, v, bold }: { l: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? 'border-t border-slate-200 pt-1 text-base font-extrabold text-navy-900' : ''}`}><span>{l}</span><span>{v}</span></div>
}
