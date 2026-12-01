import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, getDocs, updateDoc, writeBatch, doc as fdoc } from 'firebase/firestore'
import { Database, Download, FlaskConical, ImagePlus, Send, Trash2, Upload } from 'lucide-react'
import { db } from '../lib/firebase'
import { authError, useAuth } from '../lib/auth'
import { audit, imageToDataUrl, sdoc, useCol } from '../lib/db'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { clearDemo, hasDemo, loadDemo } from '../lib/demo'
import { downloadJson } from '../lib/export'
import { CURRENCIES } from '../lib/perms'
import { formatDateTime } from '../lib/format'
import { ymd } from '../lib/calc'
import { DEFAULT_SUB_ALERT_DAYS } from '../lib/alerts'
import type { Complaint } from '../lib/types'
import { Confirm, Field, NumInput, PageHead, useToast } from '../components/ui'

const BACKUP_COLS = ['products', 'customers', 'suppliers', 'sales', 'purchases', 'payments', 'returns', 'expenses', 'cashMoves']

interface AuditRow { who: string; action: string; entity: string; detail: string; createdAt: number }

export default function Settings() {
  const { store, user, member, role, plan } = useAuth()
  const toast = useToast()
  const [f, setF] = useState({ name: '', phone: '', address: '', currency: 'MRU', logo: '', defaultMinStock: 0, subAlertDays: DEFAULT_SUB_ALERT_DAYS })
  const [busy, setBusy] = useState('')
  const [demo, setDemo] = useState(false)
  const [confirm, setConfirm] = useState<'load' | 'clear' | 'restore' | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [cm, setCm] = useState({ subject: '', message: '' })
  const { data: logs } = useCol<AuditRow>('audit', role === 'owner' || role === 'manager')
  const sid = store?.id

  useEffect(() => {
    if (store) {
      setF({
        name: store.name,
        phone: store.phone ?? '',
        address: store.address ?? '',
        currency: store.currency,
        logo: store.logo ?? '',
        defaultMinStock: store.defaultMinStock ?? 0,
        subAlertDays: store.subAlertDays ?? DEFAULT_SUB_ALERT_DAYS,
      })
    }
  }, [store])
  useEffect(() => { if (sid) hasDemo(sid).then(setDemo).catch(() => undefined) }, [sid])

  if (!store || !user) return null
  const who = member?.name ?? user.uid

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!sid) return
    const name = f.name.trim().slice(0, 120)
    if (!name) return toast('اسم المحل مطلوب', false)
    setBusy('save')
    try {
      await updateDoc(fdoc(db, 'stores', sid), {
        name,
        phone: f.phone.trim().slice(0, 40),
        address: f.address.trim().slice(0, 250),
        currency: f.currency,
        logo: f.logo,
        defaultMinStock: Math.max(0, Math.min(1000000, Math.round(f.defaultMinStock || 0))),
        subAlertDays: Math.max(1, Math.min(90, Math.round(f.subAlertDays || DEFAULT_SUB_ALERT_DAYS))),
      })
      audit(sid, who, 'تعديل', 'إعدادات المحل', name); toast('تم حفظ الإعدادات')
    } catch (err) {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(err, OperationType.WRITE, `stores/${sid}`) } catch { /* logged */ }
      }
      toast(authError(err), false)
    } finally {
      setBusy('')
    }
  }

  async function backup() {
    if (!sid) return
    setBusy('backup')
    try {
      const out: Record<string, unknown[]> = {}
      for (const c of BACKUP_COLS) out[c] = (await getDocs(collection(db, 'stores', sid, c))).docs.map((d) => ({ id: d.id, ...d.data() }))
      downloadJson(`tijarti-backup-${store!.name}-${ymd(Date.now())}.json`, { app: 'tijarti-pro', version: 1, store: { name: store!.name, counters: store!.counters }, collections: out })
      audit(sid, who, 'نسخ احتياطي', 'بيانات', 'تنزيل نسخة'); toast('تم تنزيل النسخة الاحتياطية')
    } catch (err) { toast((err as Error).message, false) } finally { setBusy('') }
  }

  async function restore() {
    if (!sid || !file) return
    setBusy('restore')
    try {
      const j = JSON.parse(await file.text())
      if (j.app !== 'tijarti-pro' || !j.collections) throw new Error('ملف النسخة الاحتياطية غير صالح')
      const ops: { col: string; id: string; data: Record<string, unknown> }[] = []
      for (const c of BACKUP_COLS) for (const row of (j.collections[c] ?? []) as { id: string }[]) { const { id, ...data } = row; ops.push({ col: c, id, data }) }
      for (let i = 0; i < ops.length; i += 5) {
        const b = writeBatch(db)
        ops.slice(i, i + 5).forEach((o) => b.set(sdoc(sid, o.col, o.id), o.data))
        await b.commit()
      }
      if (j.store?.counters) await updateDoc(fdoc(db, 'stores', sid), { counters: j.store.counters })
      audit(sid, who, 'استعادة', 'بيانات', `${ops.length} سجل`); toast(`تمت استعادة ${ops.length} سجل`)
      setFile(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy('') }
  }

  async function sendComplaint(e: FormEvent) {
    e.preventDefault()
    if (!sid || !user) return
    try {
      await addDoc(collection(db, 'complaints'), { uid: user.uid, storeId: sid, storeName: store!.name, subject: cm.subject, message: cm.message, status: 'open', createdAt: Date.now() } satisfies Complaint)
      toast('تم إرسال رسالتك للإدارة'); setCm({ subject: '', message: '' })
    } catch (err) { toast((err as Error).message, false) }
  }

  const manage = role === 'owner' || role === 'manager'
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHead title="الإعدادات" />

      <form onSubmit={save} className="card space-y-4 p-5">
        <h3 className="font-extrabold text-navy-900">بيانات المحل</h3>
        <Field label="اسم المحل"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الهاتف"><input dir="ltr" className="input text-start" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="العملة" hint="الافتراضية: MRU (الأوقية الجديدة)"><select className="input" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Field label="العنوان"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="شعار المحل (يظهر كأيقونة في المحل وفي الفواتير)">
          <div className="flex flex-wrap items-center gap-3">
            {f.logo ? (
              <img src={f.logo} alt={f.name || store.name} className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1" />
            ) : (
              <div className="grid h-14 w-14 place-items-center rounded-xl bg-navy-900 text-lg font-extrabold text-white">
                {(f.name.trim() || store.name).slice(0, 1)}
              </div>
            )}
            <label className="btn-ghost cursor-pointer">
              <ImagePlus size={17} />
              <span>{f.logo ? 'تغيير الشعار' : 'اختيار شعار'}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const x = e.target.files?.[0]
                  e.target.value = ''
                  if (!x) return
                  try {
                    const url = await imageToDataUrl(x, 240, 0.8)
                    setF((cur) => ({ ...cur, logo: url }))
                  } catch (err) {
                    toast((err as Error).message, false)
                  }
                }}
              />
            </label>
            {f.logo && (
              <button type="button" className="btn-ghost text-rose-600 hover:bg-rose-50" onClick={() => setF((cur) => ({ ...cur, logo: '' }))}>
                <Trash2 size={16} /> حذف الشعار
              </button>
            )}
          </div>
        </Field>
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
          <div className="sm:col-span-2 text-sm font-extrabold text-navy-900">إعدادات التنبيهات التلقائية للمدير</div>
          <Field label="الحد الأدنى الافتراضي للمخزون" hint="يُطبَّق على المنتجات التي لم يُحدَّد لها حد خاص (0 = تنبيه عند النفاد أو حسب حد كل منتج)">
            <NumInput value={f.defaultMinStock} min={0} step="1" onChange={(v) => setF({ ...f, defaultMinStock: v })} />
          </Field>
          <Field label="التنبيه قبل انتهاء الاشتراك (بالأيام)" hint="يرسل تنبيهاً تلقائياً للمدير قبل انتهاء الباقة بهذه المدة (1–90 يوماً)">
            <NumInput value={f.subAlertDays} min={1} step="1" onChange={(v) => setF({ ...f, subAlertDays: v })} />
          </Field>
        </div>
        <button className="btn-brand" disabled={busy === 'save'}>{busy === 'save' ? 'جارٍ الحفظ…' : 'حفظ'}</button>
      </form>

      {manage && (
        <div className="card space-y-4 p-5">
          <h3 className="flex items-center gap-2 font-extrabold text-navy-900"><Database size={18} /> النسخ الاحتياطي والاستعادة</h3>
          {plan.features.backup ? (
            <>
              <button className="btn-primary" disabled={!!busy} onClick={backup}><Download size={17} /> {busy === 'backup' ? 'جارٍ التحضير…' : 'تنزيل نسخة احتياطية'}</button>
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <input type="file" accept="application/json" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                <button className="btn-ghost" disabled={!file || !!busy} onClick={() => setConfirm('restore')}><Upload size={17} /> استعادة من ملف</button>
              </div>
              <p className="text-xs text-slate-500">الاستعادة تُعيد كتابة السجلات الموجودة في الملف (بنفس المعرّفات) ولا تحذف سجلات أخرى.</p>
            </>
          ) : <p className="text-sm text-slate-500">🔒 النسخ الاحتياطي متاح في الباقة الاحترافية وما فوق.</p>}
        </div>
      )}

      {manage && (
        <div className="card space-y-3 p-5">
          <h3 className="flex items-center gap-2 font-extrabold text-navy-900"><FlaskConical size={18} /> بيانات تجريبية (اختيارية)</h3>
          <p className="text-sm text-slate-600">لتجربة النظام. تُعلَّم كلها بـ«تجريبي» وتُحذف بضغطة واحدة دون المساس ببياناتك الحقيقية. لكنها تظهر في الأرقام والتقارير ما دامت موجودة، فاحذفها قبل بدء العمل الفعلي.</p>
          {demo ? <button className="btn bg-rose-600 text-white hover:bg-rose-700" disabled={!!busy} onClick={() => setConfirm('clear')}><Trash2 size={17} /> حذف البيانات التجريبية</button>
            : <button className="btn-ghost" disabled={!!busy} onClick={() => setConfirm('load')}>تحميل بيانات تجريبية</button>}
        </div>
      )}

      <form onSubmit={sendComplaint} className="card space-y-3 p-5">
        <h3 className="font-extrabold text-navy-900">تواصل مع إدارة المنصة / شكوى</h3>
        <Field label="الموضوع"><input className="input" required value={cm.subject} onChange={(e) => setCm({ ...cm, subject: e.target.value })} /></Field>
        <Field label="الرسالة"><textarea className="input" rows={3} required value={cm.message} onChange={(e) => setCm({ ...cm, message: e.target.value })} /></Field>
        <button className="btn-ghost"><Send size={16} /> إرسال</button>
      </form>

      {manage && (
        <div className="card p-5">
          <h3 className="mb-3 font-extrabold text-navy-900">سجل العمليات المهمة</h3>
          {logs.length === 0 ? <p className="text-sm text-slate-500">لا توجد عمليات مسجّلة بعد.</p> : (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
              {logs.slice(0, 100).map((l) => <div key={l.id} className="py-2"><b>{l.who}</b> — {l.action} {l.entity}: {l.detail}<div className="text-xs text-slate-400">{formatDateTime(l.createdAt)}</div></div>)}
            </div>
          )}
        </div>
      )}

      {confirm === 'load' && <Confirm danger={false} text="تحميل بيانات تجريبية إلى متجرك؟" onNo={() => setConfirm(null)} onYes={async () => { setConfirm(null); setBusy('demo'); try { await loadDemo(store.id, who); setDemo(true); toast('تم تحميل البيانات التجريبية') } catch (e) { toast((e as Error).message, false) } finally { setBusy('') } }} />}
      {confirm === 'clear' && <Confirm text="حذف كل البيانات التجريبية فقط؟" onNo={() => setConfirm(null)} onYes={async () => { setConfirm(null); setBusy('demo'); try { await clearDemo(store.id); setDemo(false); toast('تم حذف البيانات التجريبية') } catch (e) { toast((e as Error).message, false) } finally { setBusy('') } }} />}
      {confirm === 'restore' && <Confirm danger={false} text="استعادة البيانات من الملف المحدد؟" onNo={() => setConfirm(null)} onYes={() => { setConfirm(null); restore() }} />}
    </div>
  )
}
