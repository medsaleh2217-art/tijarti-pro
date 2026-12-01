import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import {
  Bot,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  Plus,
  Send,
  Settings2,
  Trash2,
  Upload,
  Volume2,
  AlertCircle,
  Play,
  HelpCircle,
  X,
} from 'lucide-react'
import { authError, useAuth } from '../lib/auth'
import { auth, db } from '../lib/firebase'
import { audit, scol, sdoc, useCol } from '../lib/db'
import { OperationType, handleFirestoreError } from '../lib/firestoreError'
import { createSale } from '../lib/ops'
import { formatDateTime, formatMoney, formatNum } from '../lib/format'
import {
  DEFAULT_AI_SALES_SETTINGS,
  applyLenientDefaults,
  createDraftFromAiResponse,
  draftToSaleProposal,
  getNextClarification,
  matchSavedRule,
  mergeAiSalesSettings,
  mergeDraftWithAiFollowUp,
  tryApplyDirectAnswer,
  tryMatchExactPresetRule,
  type AiSaleDraft,
  type ClarificationPrompt,
  type ParsedAiSaleResponse,
  type ResolvedAiProposal,
} from '../lib/aiSales'
import type {
  AiRuleMode,
  AiSalesLog,
  AiSalesRule,
  AiSalesSettings,
  Party,
  Product,
  Sale,
  WithId,
} from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Empty, Field, NumInput, PageHead, Spinner, Tabs, useToast } from '../components/ui'

interface SpeechRecLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike
    webkitSpeechRecognition?: new () => SpeechRecLike
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('تعذر قراءة التسجيل الصوتي'))
    reader.readAsDataURL(blob)
  })
}

function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

function describeMicError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name ?? ''
  const msg = err instanceof Error ? err.message : String(err ?? '')
  const inIframe = typeof window !== 'undefined' && window.self !== window.top

  if (!window.isSecureContext) {
    return 'الوصول إلى الميكروفون يتطلب اتصالاً آمناً (HTTPS).'
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return inIframe
      ? 'تم حظر إذن الميكروفون داخل نافذة المعاينة الحالية. فعّل إذن الميكروفون للموقع وإطار المعاينة معاً، أو استخدم زر «رفع ملف صوتي» أو كتابة الجملة مباشرة.'
      : 'تم رفض إذن الميكروفون من المتصفح. افتح إعدادات الموقع في شريط العنوان واسمح بالميكروفون ثم أعد المحاولة.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'لم يتم العثور على ميكروفون متصل بهذا الجهاز.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return 'الميكروفون مشغول بتطبيق آخر حالياً. أغلقه ثم أعد المحاولة.'
  }
  return `تعذر تشغيل الميكروفون (${name || msg || 'خطأ غير معروف'}). يمكنك رفع ملف صوتي أو كتابة الجملة مباشرة.`
}

export default function AiSales() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const { data: products, loading: prodLoading } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const { data: rules } = useCol<AiSalesRule>('aiSalesRules')
  const { data: logs } = useCol<AiSalesLog>('aiSalesLogs')
  const { data: sales } = useCol<Sale>('sales')

  const [settingsForm, setSettingsForm] = useState<AiSalesSettings>(DEFAULT_AI_SALES_SETTINGS)
  const [savingSettings, setSavingSettings] = useState(false)
  const [lenientMode, setLenientMode] = useState(true)

  const [transcript, setTranscript] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceLevel, setVoiceLevel] = useState(0)
  const [processing, setProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [retryWait, setRetryWait] = useState(0)
  const [pendingDraft, setPendingDraft] = useState<AiSaleDraft | null>(null)
  const [proposal, setProposal] = useState<{
    transcript: string
    matchedRulePhrase?: string
    data: ResolvedAiProposal
  } | null>(null)
  const [lastExecuted, setLastExecuted] = useState<{
    sale: WithId<Sale>
    transcript: string
    summary: string
  } | null>(null)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)

  // نموذج إضافة جملة / أمر محفوظ
  const [rulePhrase, setRulePhrase] = useState('')
  const [ruleLabel, setRuleLabel] = useState('')
  const [ruleMode, setRuleMode] = useState<AiRuleMode>('smart_parse')
  const [ruleProductId, setRuleProductId] = useState('')
  const [ruleQty, setRuleQty] = useState(1)
  const [rulePrice, setRulePrice] = useState(0)
  const [ruleCustomer, setRuleCustomer] = useState('')
  const [ruleMethod, setRuleMethod] = useState<'cash' | 'credit' | 'partial'>('cash')
  const [savingRule, setSavingRule] = useState(false)

  const speechRef = useRef<SpeechRecLike | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const meterTimerRef = useRef<number | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const latestTranscriptRef = useRef('')
  const pendingDraftRef = useRef<AiSaleDraft | null>(null)
  const activeClarificationRef = useRef<ClarificationPrompt | null>(null)
  const voiceSessionRef = useRef(false)
  const autoFollowupTimerRef = useRef<number | null>(null)
  const hasSpokenRef = useRef(true)
  const lenientModeRef = useRef(true)
  const lastFailedBlobRef = useRef<Blob | null>(null)
  const lastFailedTextRef = useRef<string>('')
  const mountedRef = useRef(true)

  lenientModeRef.current = lenientMode

  const canManageSettings = role === 'owner' || role === 'manager'
  const actorName = member?.name ?? user?.displayName ?? user?.email ?? 'موظف'

  const activeClarification = useMemo(
    () => (pendingDraft ? getNextClarification(pendingDraft) : null),
    [pendingDraft],
  )
  activeClarificationRef.current = activeClarification

  function updatePendingDraft(next: AiSaleDraft | null) {
    pendingDraftRef.current = next
    activeClarificationRef.current = next ? getNextClarification(next) : null
    setPendingDraft(next)
  }

  useEffect(() => {
    setSettingsForm(mergeAiSalesSettings(store?.aiSalesSettings))
  }, [store?.aiSalesSettings])

  useEffect(() => {
    if (!store?.id) return
    try {
      const saved = window.localStorage.getItem(`tijarti_ai_lenient_${store.id}`)
      setLenientMode(saved !== '0')
    } catch {
      setLenientMode(true)
    }
  }, [store?.id])

  useEffect(() => {
    if (retryWait <= 0) return
    const timer = window.setInterval(() => {
      setRetryWait((s) => (s > 1 ? s - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [retryWait])

  function cleanupAudioMonitors() {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current)
      meterTimerRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined)
      audioCtxRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setVoiceLevel(0)
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (autoFollowupTimerRef.current !== null) {
        window.clearTimeout(autoFollowupTimerRef.current)
        autoFollowupTimerRef.current = null
      }
      try { speechRef.current?.stop() } catch { /* ignore */ }
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop()
        }
      } catch { /* ignore */ }
      cleanupAudioMonitors()
    }
  }, [])

  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const salesById = useMemo(() => new Map(sales.map((s) => [s.id, s])), [sales])
  const activeRules = useMemo(() => rules.filter((r) => r.active), [rules])

  if (!store || !user) return null
  if (prodLoading) return <Spinner />

  const currentSettings = mergeAiSalesSettings(store.aiSalesSettings)

  function speakConfirmation(text: string) {
    if (!currentSettings.voiceFeedback || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(text)
      utt.lang = 'ar-SA'
      const arVoice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('ar'))
      if (arVoice) utt.voice = arVoice
      window.speechSynthesis.speak(utt)
    } catch {
      /* تجاهل أخطاء النطق في المتصفحات غير الداعمة */
    }
  }

  function speakClarification(text: string, onDone?: () => void) {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      onDone?.()
    }
    if (!currentSettings.voiceFeedback || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      finish()
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(text)
      utt.lang = 'ar-SA'
      const arVoice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('ar'))
      if (arVoice) utt.voice = arVoice
      utt.onend = finish
      utt.onerror = finish
      window.speechSynthesis.speak(utt)
      window.setTimeout(finish, 6000)
    } catch {
      finish()
    }
  }

  function cancelPendingDialogue() {
    voiceSessionRef.current = false
    if (autoFollowupTimerRef.current !== null) {
      window.clearTimeout(autoFollowupTimerRef.current)
      autoFollowupTimerRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel() } catch { /* ignore */ }
    }
    updatePendingDraft(null)
    setErrorMsg('')
  }

  async function writeAiLog(entry: Omit<AiSalesLog, 'by' | 'createdAt'>) {
    if (!store) return
    const payload: AiSalesLog = {
      transcript: entry.transcript.trim().slice(0, 1000) || '—',
      ...(entry.matchedRulePhrase ? { matchedRulePhrase: entry.matchedRulePhrase.slice(0, 180) } : {}),
      status: entry.status,
      summary: entry.summary.trim().slice(0, 300) || 'عملية بيع بالذكاء الاصطناعي',
      ...(entry.saleId ? { saleId: entry.saleId } : {}),
      ...(typeof entry.saleNumber === 'number' ? { saleNumber: entry.saleNumber } : {}),
      ...(typeof entry.total === 'number' ? { total: entry.total } : {}),
      ...(entry.customerName ? { customerName: entry.customerName.slice(0, 120) } : {}),
      ...(entry.error ? { error: entry.error.slice(0, 300) } : {}),
      by: actorName.slice(0, 120),
      createdAt: Date.now(),
    }
    try {
      await addDoc(scol(store.id, 'aiSalesLogs'), payload)
    } catch {
      /* لا نوقف تدفق البيع إذا تعذر كتابة السجل */
    }
  }

  async function executeConfirmedProposal(
    rawTranscript: string,
    resolved: ResolvedAiProposal,
    matchedRulePhrase?: string,
  ) {
    if (!store || !resolved.saleInput) {
      toast('تعذر إتمام البيع: تحقق من توفر الكميات وبيانات الزبون', false)
      return
    }
    setProcessing(true)
    setErrorMsg('')
    try {
      const sale = await createSale(store.id, actorName, resolved.saleInput)
      const fullSale = sale as WithId<Sale>
      audit(
        store.id,
        actorName,
        'بيع ذكي',
        'فاتورة',
        `S-${String(sale.number).padStart(4, '0')} • ${sale.total} (${rawTranscript.slice(0, 80)})`,
      )
      await writeAiLog({
        transcript: rawTranscript,
        matchedRulePhrase,
        status: 'executed',
        summary: resolved.summary,
        saleId: fullSale.id,
        saleNumber: sale.number,
        total: sale.total,
        customerName: sale.customerName ?? resolved.customerName,
      })
      updatePendingDraft(null)
      voiceSessionRef.current = false
      setProposal(null)
      setLastExecuted({
        sale: fullSale,
        transcript: rawTranscript,
        summary: resolved.summary,
      })
      setTranscript('')
      toast(`تم تسجيل البيع تلقائياً: فاتورة S-${String(sale.number).padStart(4, '0')}`)
      speakConfirmation('تم')
    } catch (e) {
      const msg = authError(e)
      if ((e as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(e, OperationType.WRITE, `stores/${store.id}/sales`) } catch { /* logged */ }
      }
      setErrorMsg(msg)
      await writeAiLog({
        transcript: rawTranscript,
        matchedRulePhrase,
        status: 'failed',
        summary: resolved.summary,
        error: msg,
      })
      toast(msg, false)
    } finally {
      setProcessing(false)
    }
  }

  async function parseViaServer(payload: {
    transcript: string
    pendingStep?: string
    pendingDraft?: AiSaleDraft
  }): Promise<ParsedAiSaleResponse> {
    if (!store) throw new Error('المتجر غير محدد')
    const idToken = await auth.currentUser?.getIdToken()
    if (!idToken) throw new Error('يرجى إعادة تسجيل الدخول لاستخدام المساعد الذكي.')
    const res = await fetch('/api/ai/parse-sale', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        storeId: store.id,
        transcript: payload.transcript,
        currency: store.currency,
        triggerPrefix: currentSettings.triggerPrefix,
        defaultCustomerName: currentSettings.defaultCustomerName,
        ...(payload.pendingStep ? { pendingStep: payload.pendingStep } : {}),
        ...(payload.pendingDraft
          ? {
              pendingDraft: {
                items: payload.pendingDraft.items.map((it) => ({
                  productId: it.productId,
                  productName: it.productName,
                  unit: it.unit,
                  qty: it.qty,
                  qtyExplicit: it.qtyExplicit,
                  unitPrice: it.unitPrice,
                  priceExplicit: it.priceExplicit,
                })),
                method: payload.pendingDraft.method,
                methodExplicit: payload.pendingDraft.methodExplicit,
                customerName: payload.pendingDraft.customerName,
                paid: payload.pendingDraft.paid,
              },
            }
          : {}),
        savedRules: activeRules.map((r) => ({
          phrase: r.phrase,
          label: r.label,
          mode: r.mode,
          defaultProductId: r.defaultProductId,
          defaultProductName: r.defaultProductName,
          defaultQty: r.defaultQty,
          defaultPrice: r.defaultPrice,
          defaultCustomerName: r.defaultCustomerName,
          defaultMethod: r.defaultMethod,
        })),
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          unit: p.unit,
          sell: p.sell,
          qty: p.qty,
          sku: p.sku,
          barcode: p.barcode,
        })),
        customers: customers.map((c) => ({
          id: c.id,
          name: c.name,
        })),
      }),
    })

    const body = (await res.json()) as ParsedAiSaleResponse & { error?: string; retryAfterSeconds?: number }
    if (!res.ok) {
      if (typeof body.retryAfterSeconds === 'number' && body.retryAfterSeconds > 0) {
        setRetryWait(body.retryAfterSeconds)
      }
      throw new Error(body.error || 'تعذر تحليل الجملة عبر خادم الذكاء الاصطناعي.')
    }
    return body
  }

  function updateLenientMode(next: boolean) {
    setLenientMode(next)
    lenientModeRef.current = next
    if (!store?.id) return
    try {
      window.localStorage.setItem(`tijarti_ai_lenient_${store.id}`, next ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  async function finalizeOrClarifyDraft(draft: AiSaleDraft, overrideAuto?: boolean, forceLenient = false) {
    const workingDraft =
      lenientModeRef.current || forceLenient
        ? applyLenientDefaults(draft, currentSettings.defaultCustomerName)
        : draft
    const nextPrompt = getNextClarification(workingDraft)
    if (nextPrompt !== null) {
      updatePendingDraft(workingDraft)
      setTranscript('')
      speakClarification(nextPrompt.spokenQuestion, () => {
        if (!voiceSessionRef.current || !mountedRef.current || !pendingDraftRef.current) return
        if (autoFollowupTimerRef.current !== null) {
          window.clearTimeout(autoFollowupTimerRef.current)
        }
        autoFollowupTimerRef.current = window.setTimeout(() => {
          autoFollowupTimerRef.current = null
          if (!mountedRef.current || !pendingDraftRef.current || !voiceSessionRef.current) return
          void startVoiceCapture()
        }, 350)
      })
      return
    }

    updatePendingDraft(null)
    voiceSessionRef.current = false

    const effectiveSettings =
      typeof overrideAuto === 'boolean'
        ? { ...currentSettings, autoExecute: overrideAuto }
        : currentSettings

    const combinedTranscript = workingDraft.transcriptHistory.join(' ← ')
    const resolved = draftToSaleProposal({ draft: workingDraft, settings: effectiveSettings })

    if (resolved.canAutoExecute && resolved.saleInput) {
      await executeConfirmedProposal(combinedTranscript, resolved, workingDraft.matchedRulePhrase)
      return
    }

    await writeAiLog({
      transcript: combinedTranscript,
      matchedRulePhrase: draft.matchedRulePhrase,
      status: 'preview',
      summary: resolved.summary,
      total: resolved.total,
      customerName: resolved.customerName,
    })

    setProposal({
      transcript: combinedTranscript,
      matchedRulePhrase: draft.matchedRulePhrase,
      data: resolved,
    })

    if (resolved.warnings.length > 0) {
      toast('تحتاج العملية إلى مراجعة سريعة قبل الاعتماد', false)
    }
  }

  async function handleAnalyzeAndRun(inputText: string, overrideAuto?: boolean, forceFresh?: boolean) {
    if (!store) return
    const cleaned = inputText.trim()
    if (!cleaned) {
      toast('اكتب أو انطق جملة البيع أولاً', false)
      return
    }
    if (!currentSettings.enabled) {
      toast('أداة المساعد الذكي معطّلة حالياً من الإعدادات', false)
      return
    }

    setErrorMsg('')
    setRetryWait(0)
    lastFailedBlobRef.current = null
    lastFailedTextRef.current = ''
    setProposal(null)
    setLastExecuted(null)

    const currentDraft = forceFresh ? null : pendingDraftRef.current
    const currentPrompt = forceFresh ? null : activeClarificationRef.current
    if (forceFresh) {
      updatePendingDraft(null)
    }

    if (currentDraft && currentPrompt) {
      const direct = tryApplyDirectAnswer({
        draft: currentDraft,
        prompt: currentPrompt,
        answer: cleaned,
        customers,
      })
      if (direct.handled) {
        await finalizeOrClarifyDraft(direct.nextDraft, overrideAuto)
        return
      }

      setProcessing(true)
      try {
        const parsed = await parseViaServer({
          transcript: cleaned,
          pendingStep: currentPrompt.step,
          pendingDraft: currentDraft,
        })
        const merged = mergeDraftWithAiFollowUp({
          draft: currentDraft,
          prompt: currentPrompt,
          parsed,
          products,
          customers,
          settings: currentSettings,
          answer: cleaned,
        })
        setProcessing(false)
        await finalizeOrClarifyDraft(merged, overrideAuto)
      } catch (err) {
        lastFailedTextRef.current = cleaned
        const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الإجابة.'
        setErrorMsg(msg)
        toast(msg, false)
        setProcessing(false)
      }
      return
    }

    const { matchedRule, triggerFound } = matchSavedRule(cleaned, rules, currentSettings)
    if (currentSettings.requireTriggerPhrase && !triggerFound) {
      const msg = `يجب أن تحتوي الجملة على إحدى الجمل المحفوظة أو عبارة "${currentSettings.triggerPrefix}".`
      setErrorMsg(msg)
      toast(msg, false)
      return
    }

    // تنفيذ فوري بدون استهلاك حصة Gemini إذا طابقت الجملة قاعدة "بيعة جاهزة" محفوظة بالكامل
    const presetDraft = tryMatchExactPresetRule({
      transcript: cleaned,
      rules,
      products,
      customers,
      settings: currentSettings,
    })
    if (presetDraft) {
      await finalizeOrClarifyDraft(presetDraft, overrideAuto)
      return
    }

    setProcessing(true)
    try {
      const parsed = await parseViaServer({ transcript: cleaned })
      const draft = createDraftFromAiResponse({
        transcript: cleaned,
        parsed,
        matchedRule,
        products,
        customers,
        settings: currentSettings,
      })
      setProcessing(false)
      await finalizeOrClarifyDraft(draft, overrideAuto)
    } catch (err) {
      lastFailedTextRef.current = cleaned
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الأمر.'
      setErrorMsg(msg)
      await writeAiLog({
        transcript: cleaned,
        matchedRulePhrase: matchedRule?.phrase,
        status: 'failed',
        summary: 'فشل تحليل الأمر الذكي',
        error: msg,
      })
      toast(msg, false)
      setProcessing(false)
    }
  }

  async function transcribeAndExecuteBlob(blob: Blob) {
    if (blob.size === 0 || !store) return
    setProcessing(true)
    setErrorMsg('')
    setRetryWait(0)
    lastFailedBlobRef.current = null
    lastFailedTextRef.current = ''
    try {
      if (blob.size > 2.9 * 1024 * 1024) {
        throw new Error('حجم التسجيل الصوتي كبير جداً (الحد الأقصى 4MB). سجّل جملة أقصر.')
      }
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) throw new Error('يرجى إعادة تسجيل الدخول لاستخدام المساعد الذكي.')
      const audioBase64 = await blobToBase64(blob)
      const mimeType = (blob.type || 'audio/webm').split(';')[0]
      const trRes = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          storeId: store.id,
          audioBase64,
          mimeType,
          productNames: products.slice(0, 50).map((p) => p.name),
          ...(activeClarificationRef.current ? { pendingStep: activeClarificationRef.current.step } : {}),
        }),
      })
      const trData = (await trRes.json()) as { text?: string; error?: string; retryAfterSeconds?: number }
      if (!trRes.ok || !trData.text) {
        if (typeof trData.retryAfterSeconds === 'number' && trData.retryAfterSeconds > 0) {
          setRetryWait(trData.retryAfterSeconds)
        }
        throw new Error(trData.error || 'تعذر تفريغ التسجيل الصوتي')
      }
      setTranscript(trData.text)
      setProcessing(false)
      await handleAnalyzeAndRun(trData.text)
    } catch (err) {
      lastFailedBlobRef.current = blob
      voiceSessionRef.current = false
      setProcessing(false)
      const msg = err instanceof Error ? err.message : 'فشل تفريغ الصوت'
      setErrorMsg(msg)
      toast(msg, false)
    }
  }

  function startSpeechRecognitionFallback() {
    const SpeechCtor = getSpeechRecognitionCtor()
    if (!SpeechCtor) return false
    try {
      const rec = new SpeechCtor()
      rec.lang = 'ar-SA'
      rec.continuous = false
      rec.interimResults = true
      latestTranscriptRef.current = ''
      rec.onresult = (event) => {
        let full = ''
        for (let i = 0; i < event.results.length; i++) {
          full += `${event.results[i][0]?.transcript ?? ''} `
        }
        const clean = full.trim()
        latestTranscriptRef.current = clean
        setTranscript(clean)
      }
      rec.onerror = (ev) => {
        setListening(false)
        if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          voiceSessionRef.current = false
          setErrorMsg(`تعذر التقاط الصوت عبر المتصفح (${ev.error}). يمكنك رفع ملف صوتي أو كتابة الجملة مباشرة.`)
        }
      }
      rec.onend = () => {
        setListening(false)
        const spoken = latestTranscriptRef.current.trim()
        if (spoken) {
          void handleAnalyzeAndRun(spoken)
        }
      }
      speechRef.current = rec
      setListening(true)
      rec.start()
      return true
    } catch {
      setListening(false)
      return false
    }
  }

  async function startVoiceCapture() {
    if (listening || processing) return
    setErrorMsg('')
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel() } catch { /* ignore */ }
    }

    // المسار الأساسي: التقاط الصوت عبر getUserMedia + MediaRecorder ثم تفريغه وتنفيذه عبر Gemini
    if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
        streamRef.current = stream
        const mimeType = pickAudioMimeType()
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
        chunksRef.current = []
        hasSpokenRef.current = false
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data)
        }
        recorder.onstop = () => {
          const finalType = recorder.mimeType || mimeType || 'audio/webm'
          const blob = new Blob(chunksRef.current, { type: finalType })
          cleanupAudioMonitors()
          setListening(false)
          if (blob.size < 450) {
            voiceSessionRef.current = false
            setErrorMsg('التسجيل فارغ أو قصير جداً. جرّب الضغط والتحدث أو اكتب الجملة مباشرة.')
            return
          }
          void transcribeAndExecuteBlob(blob)
        }

        // مراقبة مستوى الصوت مع معايرة تلقائية لضوضاء المحل والإيقاف عند هدوء الكلام
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AudioCtx) {
          try {
            const ctx = new AudioCtx()
            audioCtxRef.current = ctx
            const src = ctx.createMediaStreamSource(stream)
            const analyser = ctx.createAnalyser()
            analyser.fftSize = 512
            src.connect(analyser)
            const buf = new Uint8Array(analyser.fftSize)
            const startedAt = Date.now()
            let lastSpeechAt = Date.now()
            let noiseSamplesSum = 0
            let noiseSamplesCount = 0
            let noiseFloor = 0.012

            meterTimerRef.current = window.setInterval(() => {
              analyser.getByteTimeDomainData(buf)
              let sumSq = 0
              for (let i = 0; i < buf.length; i++) {
                const norm = (buf[i] - 128) / 128
                sumSq += norm * norm
              }
              const rms = Math.sqrt(sumSq / buf.length)
              const level = Math.min(100, Math.round(rms * 380))
              setVoiceLevel(level)

              const now = Date.now()
              const elapsed = now - startedAt
              if (elapsed <= 420) {
                noiseSamplesSum += rms
                noiseSamplesCount += 1
                noiseFloor = noiseSamplesSum / noiseSamplesCount
                return
              }

              const speechThreshold = Math.max(0.012, Math.min(0.18, noiseFloor * 1.85))
              if (rms > speechThreshold) {
                hasSpokenRef.current = true
                lastSpeechAt = now
              } else if (
                elapsed >= 1400 &&
                ((hasSpokenRef.current && now - lastSpeechAt > 2100) || elapsed > 18000)
              ) {
                if (recorder.state !== 'inactive') {
                  recorder.stop()
                }
              }
            }, 120)
          } catch {
            /* استمر في التسجيل بدون محلل مستوى الصوت */
          }
        }

        recorderRef.current = recorder
        setListening(true)
        recorder.start(250)
        return
      } catch (err) {
        cleanupAudioMonitors()
        setListening(false)
        // جرّب SpeechRecognition فقط إذا لم يكن خطأ رفض صريح من المستخدم
        const name = err instanceof DOMException ? err.name : ''
        if (name !== 'NotAllowedError' && name !== 'PermissionDeniedError' && startSpeechRecognitionFallback()) {
          return
        }
        voiceSessionRef.current = false
        const msg = describeMicError(err)
        setErrorMsg(msg)
        toast('تعذر فتح الميكروفون — راجع الرسالة أسفل الزر', false)
        return
      }
    }

    if (startSpeechRecognitionFallback()) {
      return
    }

    voiceSessionRef.current = false
    const unsupportedMsg = 'المتصفح لا يدعم التسجيل المباشر من الميكروفون هنا. يمكنك رفع ملف صوتي أو كتابة الجملة مباشرة.'
    setErrorMsg(unsupportedMsg)
    toast(unsupportedMsg, false)
  }

  async function toggleVoiceCapture() {
    if (listening) {
      setListening(false)
      try { speechRef.current?.stop() } catch { /* ignore */ }
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop()
        }
      } catch {
        cleanupAudioMonitors()
      }
      return
    }
    voiceSessionRef.current = true
    await startVoiceCapture()
  }

  async function saveSettings(nextSettings: AiSalesSettings) {
    if (!store || !canManageSettings) return
    setSavingSettings(true)
    try {
      const normalized = mergeAiSalesSettings(nextSettings)
      await updateDoc(doc(db, 'stores', store.id), {
        aiSalesSettings: normalized,
      })
      audit(store.id, actorName, 'تحديث', 'إعدادات المساعد الذكي', normalized.triggerPrefix)
      toast('تم حفظ إعدادات المساعد الذكي')
    } catch (e) {
      if ((e as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(e, OperationType.WRITE, `stores/${store.id}`) } catch { /* logged */ }
      }
      toast(authError(e), false)
    } finally {
      setSavingSettings(false)
    }
  }

  async function addRule(e: FormEvent) {
    e.preventDefault()
    if (!store) return
    const phrase = rulePhrase.trim().slice(0, 180)
    const label = (ruleLabel.trim() || phrase).slice(0, 100)
    if (!phrase) return toast('أدخل نص الجملة أولاً', false)
    if (ruleMode === 'preset_sale' && !ruleProductId) {
      return toast('اختر المنتج المرتبط بالبيعة الجاهزة', false)
    }

    const selectedProd = ruleProductId ? productsById.get(ruleProductId) : undefined
    const payload: AiSalesRule = {
      phrase,
      label,
      mode: ruleMode,
      active: true,
      ...(selectedProd ? { defaultProductId: selectedProd.id, defaultProductName: selectedProd.name } : {}),
      ...(ruleMode === 'preset_sale' ? {
        defaultQty: Math.max(0.01, Number(ruleQty) || 1),
        defaultPrice: rulePrice > 0 ? rulePrice : selectedProd?.sell ?? 0,
        defaultMethod: ruleMethod,
      } : {}),
      ...(ruleCustomer.trim() ? { defaultCustomerName: ruleCustomer.trim().slice(0, 120) } : {}),
      by: actorName.slice(0, 120),
      createdAt: Date.now(),
    }

    setSavingRule(true)
    try {
      await addDoc(scol(store.id, 'aiSalesRules'), payload)
      audit(store.id, actorName, 'إضافة', 'جملة ذكية', phrase)
      setRulePhrase('')
      setRuleLabel('')
      setRuleProductId('')
      setRuleQty(1)
      setRulePrice(0)
      setRuleCustomer('')
      toast('تم حفظ الجملة بنجاح')
    } catch (err) {
      if ((err as { code?: string })?.code === 'permission-denied') {
        try { handleFirestoreError(err, OperationType.WRITE, `stores/${store.id}/aiSalesRules`) } catch { /* logged */ }
      }
      toast(authError(err), false)
    } finally {
      setSavingRule(false)
    }
  }

  async function toggleRuleActive(r: WithId<AiSalesRule>) {
    if (!store) return
    try {
      await updateDoc(sdoc(store.id, 'aiSalesRules', r.id), { active: !r.active })
    } catch (err) {
      toast(authError(err), false)
    }
  }

  async function removeRule(id: string) {
    if (!store) return
    try {
      await deleteDoc(sdoc(store.id, 'aiSalesRules', id))
      toast('تم حذف الجملة')
    } catch (err) {
      toast(authError(err), false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="المساعد الذكي للمبيعات"
        sub="أضف جمل التيسير الخاصة بك، واضغط الزر ليتولى الذكاء الاصطناعي تسجيل الفواتير وتحديث المخزون تلقائياً أثناء انشغالك"
      >
        {canManageSettings && (
          <Tabs
            value={currentSettings.autoExecute ? 'auto' : 'review'}
            onChange={(v) => {
              const next = { ...settingsForm, autoExecute: v === 'auto' }
              setSettingsForm(next)
              void saveSettings(next)
            }}
            items={[
              ['auto', 'تنفيذ تلقائي فوري'],
              ['review', 'مراجعة قبل التأكيد'],
            ]}
          />
        )}
      </PageHead>

      {/* منطقة التنفيذ الصوتي والأوامر الذكية */}
      <section className="card p-5 lg:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <Bot size={16} className="text-brand-600" />
            <span>يدعم اللهجة الحسانية الموريتانية والأجواء الصاخبة</span>
          </div>
          <Tabs
            value={lenientMode ? 'fast' : 'ask'}
            onChange={(v) => updateLenientMode(v === 'fast')}
            items={[
              ['fast', 'متساهل وسريع (للانشغال)'],
              ['ask', 'يسأل عن الناقص'],
            ]}
          />
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <span>مساعد المبيعات الصوتي والكتابي</span>
              <span aria-hidden="true">·</span>
              <span>{currentSettings.autoExecute ? 'التنفيذ التلقائي مفعّل' : 'وضع المراجعة قبل الاعتماد'}</span>
            </div>
            <h3 className="text-lg font-extrabold text-navy-900">
              اضغط وتحدث (مثل: «{currentSettings.triggerPrefix} ثلاث علب مسك بـ 500» أو «بواطتين أتاي كاش»)
            </h3>
            <p className="text-sm text-slate-600">
              {lenientMode
                ? 'في الوضع المتساهل: يكمل الكمية (1) والسعر المسجل والدفع نقداً تلقائياً إذا كنت مشغولاً.'
                : 'في وضع السؤال: يستفسر عن الكمية أو السعر أو الدفع خطوة بخطوة إذا لم يُذكر.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={processing || !currentSettings.enabled}
              onClick={toggleVoiceCapture}
              className={`inline-flex items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-extrabold whitespace-nowrap transition ${
                listening
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-navy-900 text-white hover:bg-navy-700'
              }`}
            >
              {listening ? <MicOff size={20} /> : <Mic size={20} />}
              <span>{listening ? 'إيقاف وإرسال الأمر الآن' : 'اضغط وتحدث لتسجيل البيع'}</span>
            </button>

            <label className={`btn-ghost cursor-pointer whitespace-nowrap !py-3.5 ${processing || listening || !currentSettings.enabled ? 'pointer-events-none opacity-50' : ''}`}>
              <Upload size={17} />
              <span>ملف صوتي</span>
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                disabled={processing || listening || !currentSettings.enabled}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void transcribeAndExecuteBlob(file)
                }}
              />
            </label>
          </div>
        </div>

        {listening && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-rose-800">
            <span className="shrink-0">جاري التسجيل — تكلّم الآن وسيتوقف تلقائياً عند انتهاء كلامك</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-rose-200/70">
              <div
                className="h-full bg-rose-600 transition-all duration-100"
                style={{ width: `${Math.max(8, voiceLevel)}%` }}
              />
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            voiceSessionRef.current = false
            void handleAnalyzeAndRun(transcript)
          }}
          className="mt-5 flex flex-col gap-2 sm:flex-row"
        >
          <input
            aria-label="نص جملة البيع"
            className="input flex-1"
            placeholder={
              activeClarification
                ? `أجب عن السؤال (مثلاً: ${activeClarification.quickReplies[0] ?? 'اكتب الإجابة'}) أو اضغط زر الميكروفون…`
                : `اكتب أو انطق: ${currentSettings.triggerPrefix} بواطتين أتاي بـ 500 توك`
            }
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          <button
            type="submit"
            disabled={processing || !transcript.trim() || !currentSettings.enabled}
            className="btn-brand whitespace-nowrap px-6"
          >
            <Send size={17} />
            <span>
              {processing
                ? 'جارٍ التحليل والتسجيل…'
                : activeClarification
                  ? 'إرسال الإجابة'
                  : 'تنفيذ البيع بالذكاء الاصطناعي'}
            </span>
          </button>
        </form>

        {/* بطاقة استكمال المعلومات الناقصة خطوة بخطوة */}
        {pendingDraft && activeClarification && (
          <div className="mt-4 space-y-3 rounded-xl border border-navy-200 bg-slate-50/90 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <HelpCircle size={20} className="mt-0.5 shrink-0 text-navy-700" />
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    سؤال تكميلي لإتمام البيع · أجب صوتياً أو كتابياً أو اختر سريعاً
                  </div>
                  <div className="mt-0.5 text-base font-extrabold text-navy-900">
                    {activeClarification.question}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={cancelPendingDialogue}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <X size={14} />
                <span>إلغاء</span>
              </button>
            </div>

            {pendingDraft.items.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {pendingDraft.items.map((it) => (
                  <div key={it.productId} className="contents">
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <span className="block text-slate-500">المنتج</span>
                      <b className="text-navy-900">{it.productName}</b>
                    </div>
                    <div className={`rounded-lg border px-3 py-2 text-xs ${it.qtyExplicit ? 'border-brand-500/40 bg-brand-50/60' : 'border-amber-200 bg-amber-50/70'}`}>
                      <span className="block text-slate-500">الكمية</span>
                      <b className="text-navy-900 tabular-nums">
                        {it.qtyExplicit ? `${formatNum(it.qty)} ${it.unit}` : 'بانتظار التحديد…'}
                      </b>
                    </div>
                    <div className={`rounded-lg border px-3 py-2 text-xs ${it.priceExplicit ? 'border-brand-500/40 bg-brand-50/60' : 'border-amber-200 bg-amber-50/70'}`}>
                      <span className="block text-slate-500">السعر للوحدة</span>
                      <b className="text-navy-900 tabular-nums">
                        {it.priceExplicit ? formatMoney(it.unitPrice, store.currency) : 'بانتظار التحديد…'}
                      </b>
                    </div>
                  </div>
                ))}
                <div className={`rounded-lg border px-3 py-2 text-xs ${pendingDraft.methodExplicit ? 'border-brand-500/40 bg-brand-50/60' : 'border-amber-200 bg-amber-50/70'}`}>
                  <span className="block text-slate-500">طريقة الدفع</span>
                  <b className="text-navy-900">
                    {pendingDraft.methodExplicit
                      ? pendingDraft.method === 'cash'
                        ? 'نقداً'
                        : pendingDraft.method === 'credit'
                          ? 'بالدين'
                          : 'دفع جزئي'
                      : 'بانتظار التحديد…'}
                  </b>
                </div>
              </div>
            )}

            {(activeClarification.quickReplies.length > 0 ||
              (pendingDraft.items.length > 0 && pendingDraft.items.every((it) => it.catalogPrice > 0))) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeClarification.quickReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    disabled={processing}
                    onClick={() => {
                      voiceSessionRef.current = false
                      void handleAnalyzeAndRun(reply)
                    }}
                    className="rounded-lg border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-extrabold text-navy-900 transition hover:border-brand-500 hover:bg-brand-50"
                  >
                    {reply}
                  </button>
                ))}
                {pendingDraft.items.length > 0 &&
                  pendingDraft.items.every((it) => it.catalogPrice > 0) &&
                  activeClarification.step !== 'customer' &&
                  activeClarification.step !== 'paid' && (
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => {
                        voiceSessionRef.current = false
                        void finalizeOrClarifyDraft(pendingDraft, undefined, true)
                      }}
                      className="rounded-lg border border-brand-500/40 bg-brand-50 px-3.5 py-1.5 text-xs font-extrabold text-brand-700 transition hover:bg-brand-100"
                    >
                      حفظ فوري بالسعر المسجل ونقداً
                    </button>
                  )}
              </div>
            )}
          </div>
        )}

        {/* الجمل المحفوظة للتشغيل السريع */}
        {activeRules.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-bold text-slate-500">جمل محفوظة للتشغيل السريع:</div>
            <div className="flex flex-wrap gap-2">
              {activeRules.map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  disabled={processing}
                  onClick={() => {
                    if (rule.mode === 'preset_sale') {
                      voiceSessionRef.current = false
                      setTranscript(rule.phrase)
                      void handleAnalyzeAndRun(rule.phrase, undefined, true)
                    } else {
                      setTranscript((prev) => {
                        const base = rule.phrase.trim()
                        if (!prev.trim()) return `${base} `
                        return prev.includes(base) ? prev : `${base} ${prev}`
                      })
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-navy-900 transition hover:border-brand-500 hover:bg-brand-50"
                >
                  <Play size={12} className="text-brand-600" />
                  <span>{rule.phrase}</span>
                  {rule.mode === 'preset_sale' && rule.defaultProductName && (
                    <span className="text-slate-500">· {rule.defaultQty ?? 1} {rule.defaultProductName}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <div className="flex items-start gap-2.5">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-600" />
              <div>
                <div>{errorMsg}</div>
                {retryWait > 0 && (
                  <div className="mt-1 text-xs font-bold text-rose-700 tabular-nums">
                    يمكنك إعادة المحاولة بعد {retryWait} ثانية
                  </div>
                )}
              </div>
            </div>
            {(lastFailedBlobRef.current || lastFailedTextRef.current) && (
              <button
                type="button"
                disabled={processing || retryWait > 0}
                onClick={() => {
                  const blob = lastFailedBlobRef.current
                  const text = lastFailedTextRef.current
                  if (blob) void transcribeAndExecuteBlob(blob)
                  else if (text) void handleAnalyzeAndRun(text)
                }}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-extrabold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
              >
                {retryWait > 0 ? `انتظر (${retryWait}ث)` : 'إعادة المحاولة الآن'}
              </button>
            )}
          </div>
        )}

        {/* تأكيد عملية بيع منفذة تلقائياً */}
        {lastExecuted && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-500/40 bg-brand-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-brand-600" />
              <div>
                <div className="text-sm font-extrabold text-navy-900">
                  تم تسجيل الفاتورة تلقائياً (<span dir="ltr">S-{String(lastExecuted.sale.number).padStart(4, '0')}</span>)
                </div>
                <div className="mt-0.5 text-xs text-slate-700">
                  {lastExecuted.summary} · الزبون: {lastExecuted.sale.customerName ?? currentSettings.defaultCustomerName} · الإجمالي:{' '}
                  <b className="tabular-nums">{formatMoney(lastExecuted.sale.total, store.currency)}</b>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn-primary whitespace-nowrap"
              onClick={() => setInvoice({ type: 'sale', doc: lastExecuted.sale })}
            >
              <FileText size={16} /> عرض الفاتورة
            </button>
          </div>
        )}

        {/* معاينة عند تعطيل التنفيذ التلقائي أو وجود تنبيه */}
        {proposal && (
          <div className="mt-4 space-y-3 rounded-xl border border-amber-300 bg-amber-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-extrabold text-navy-900">معاينة العملية المستخرجة من الجملة</div>
                <div className="text-xs text-slate-600">«{proposal.transcript}»</div>
              </div>
              <div className="text-base font-extrabold text-navy-900 tabular-nums">
                الإجمالي: {formatMoney(proposal.data.total, store.currency)}
              </div>
            </div>

            {proposal.data.warnings.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-amber-200 bg-white p-3 text-xs font-semibold text-amber-800">
                {proposal.data.warnings.map((w, idx) => (
                  <li key={idx}>• {w}</li>
                ))}
              </ul>
            )}

            {proposal.data.previewItems.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-3 py-2 text-start">المنتج</th>
                      <th className="px-3 py-2 text-start">الكمية</th>
                      <th className="px-3 py-2 text-start">سعر الوحدة</th>
                      <th className="px-3 py-2 text-start">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {proposal.data.previewItems.map((item) => (
                      <tr key={item.productId}>
                        <td className="px-3 py-2 font-bold text-navy-900">{item.productName}</td>
                        <td className="px-3 py-2 tabular-nums">{formatNum(item.qty)} {item.unit}</td>
                        <td className="px-3 py-2 tabular-nums">{formatMoney(item.price, store.currency)}</td>
                        <td className="px-3 py-2 font-bold tabular-nums">{formatMoney(item.lineTotal, store.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div>
                الزبون: <b className="text-navy-900">{proposal.data.customerName || 'غير محدد'}</b>
                <span className="mx-2">·</span>
                الدفع: <b className="text-navy-900">{proposal.data.method === 'cash' ? 'نقداً' : proposal.data.method === 'credit' ? 'بالدين' : 'جزئي'}</b>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="btn-ghost" onClick={() => setProposal(null)}>إلغاء</button>
                <button
                  type="button"
                  disabled={processing || !proposal.data.saleInput}
                  className="btn-brand"
                  onClick={() => void executeConfirmedProposal(proposal.transcript, proposal.data, proposal.matchedRulePhrase)}
                >
                  تأكيد وتسجيل الفاتورة
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* الجمل المحفوظة + إعدادات المساعد وتيسير الجملة */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* إضافة وتخزين جمل التيسير */}
        <section className="card space-y-4 p-5">
          <div>
            <h3 className="text-base font-extrabold text-navy-900">الجمل المحفوظة وأوامر التيسير</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              أضف جملاً مخصصة وخزّنها هنا؛ عند نطقها أو كتابتها يتعرف عليها الذكاء الاصطناعي وينفذ البيع تلقائياً.
            </p>
          </div>

          <form onSubmit={addRule} className="space-y-3 border-b border-slate-100 pb-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الجملة المحفوظة *">
                <input
                  className="input"
                  required
                  placeholder="مثال: تم بيع"
                  value={rulePhrase}
                  onChange={(e) => setRulePhrase(e.target.value)}
                />
              </Field>
              <Field label="وصف مختصر">
                <input
                  className="input"
                  placeholder="مثال: أمر البيع السريع"
                  value={ruleLabel}
                  onChange={(e) => setRuleLabel(e.target.value)}
                />
              </Field>
            </div>

            <Field label="طريقة عمل الجملة">
              <Tabs
                value={ruleMode}
                onChange={setRuleMode}
                items={[
                  ['smart_parse', 'تحليل ذكي لما بعد الجملة'],
                  ['preset_sale', 'تسجيل بيعة جاهزة تلقائياً'],
                ]}
              />
            </Field>

            {ruleMode === 'preset_sale' && (
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
                <Field label="المنتج *">
                  <select
                    className="input"
                    value={ruleProductId}
                    onChange={(e) => {
                      const id = e.target.value
                      setRuleProductId(id)
                      const p = productsById.get(id)
                      if (p && rulePrice === 0) setRulePrice(p.sell)
                    }}
                  >
                    <option value="">— اختر المنتج —</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({formatMoney(p.sell, store.currency)})</option>
                    ))}
                  </select>
                </Field>
                <Field label="الكمية الافتراضية">
                  <NumInput value={ruleQty} min={0.01} step="any" onChange={setRuleQty} />
                </Field>
                <Field label="السعر الافتراضي للوحدة">
                  <NumInput value={rulePrice} min={0} step="any" onChange={setRulePrice} />
                </Field>
                <Field label="طريقة الدفع">
                  <select className="input" value={ruleMethod} onChange={(e) => setRuleMethod(e.target.value as 'cash' | 'credit' | 'partial')}>
                    <option value="cash">نقداً</option>
                    <option value="credit">بالدين</option>
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <Field label="اسم الزبون الافتراضي (اختياري)">
                    <input
                      className="input"
                      placeholder={currentSettings.defaultCustomerName}
                      value={ruleCustomer}
                      onChange={(e) => setRuleCustomer(e.target.value)}
                    />
                  </Field>
                </div>
              </div>
            )}

            <button type="submit" disabled={savingRule} className="btn-primary">
              <Plus size={16} /> {savingRule ? 'جارٍ الحفظ…' : 'إضافة وحفظ الجملة'}
            </button>
          </form>

          {rules.length === 0 ? (
            <Empty text="لم تحفظ جملاً مخصصة بعد — أضف أول جملة مثل «تم بيع» من النموذج أعلاه." />
          ) : (
            <div className="divide-y divide-slate-100">
              {rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
                      <span className="truncate">«{r.phrase}»</span>
                      <span className="text-xs font-normal text-slate-400">· {r.label}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {r.mode === 'preset_sale'
                        ? `بيعة جاهزة: ${formatNum(r.defaultQty ?? 1)} ${r.defaultProductName ?? ''} (${formatMoney(r.defaultPrice ?? 0, store.currency)})`
                        : 'تحليل ذكي تلقائي للمنتج والكمية والسعر'}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleRuleActive(r)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                        r.active ? 'border-brand-500/40 bg-brand-50 text-brand-700' : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {r.active ? 'مفعّلة' : 'موقوفة'}
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف جملة ${r.phrase}`}
                      onClick={() => void removeRule(r.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* إعدادات الأداة وتيسير الجملة */}
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Settings2 size={18} className="text-navy-700" />
            <div>
              <h3 className="text-base font-extrabold text-navy-900">إعدادات المساعد وتيسير الجملة</h3>
              <p className="text-xs text-slate-500">تحكم في سلوك الذكاء الاصطناعي عند انشغالك وإعدادات الجمل الافتتاحية.</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void saveSettings(settingsForm)
            }}
            className="space-y-4"
          >
            <Field label="جملة البدء / التيسير الافتراضية" hint="مثال: «تم بيع» أو «بيع» أو «صرف»">
              <input
                className="input"
                disabled={!canManageSettings}
                value={settingsForm.triggerPrefix}
                onChange={(e) => setSettingsForm((s) => ({ ...s, triggerPrefix: e.target.value }))}
              />
            </Field>

            <Field label="اسم الزبون الافتراضي عند الانشغال" hint="يُدرج في الفاتورة تلقائياً إذا لم يُذكر اسم الزبون في الجملة">
              <input
                className="input"
                disabled={!canManageSettings}
                value={settingsForm.defaultCustomerName}
                onChange={(e) => setSettingsForm((s) => ({ ...s, defaultCustomerName: e.target.value }))}
              />
            </Field>

            <div className="space-y-2.5 border-t border-slate-100 pt-3 text-sm">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={settingsForm.enabled}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, enabled: e.target.checked }))}
                />
                <span>
                  <b className="block text-navy-900">تفعيل المساعد الذكي للمبيعات</b>
                  <span className="text-xs text-slate-500">إتاحة تسجيل المبيعات عبر الأوامر الصوتية والنصية.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={settingsForm.autoExecute}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, autoExecute: e.target.checked }))}
                />
                <span>
                  <b className="block text-navy-900">التسجيل التلقائي الفوري دون تدخل يدوي</b>
                  <span className="text-xs text-slate-500">يتولى المساعد إنشاء الفاتورة وخصم المخزون فوراً فور فهم الجملة أثناء انشغالك.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={settingsForm.requireTriggerPhrase}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, requireTriggerPhrase: e.target.checked }))}
                />
                <span>
                  <b className="block text-navy-900">اشتراط ذكر جملة محفوظة أو جملة البدء</b>
                  <span className="text-xs text-slate-500">لا ينفذ الأمر إلا إذا احتوى على «{settingsForm.triggerPrefix}» أو إحدى الجمل المحفوظة.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={settingsForm.voiceFeedback}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, voiceFeedback: e.target.checked }))}
                />
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 size={15} className="text-slate-500" />
                  <span>
                    <b className="block text-navy-900">تأكيد صوتي بعد تسجيل الفاتورة</b>
                    <span className="text-xs text-slate-500">ينطق كلمة «تم» فقط عند إتمام البيع تلقائياً.</span>
                  </span>
                </span>
              </label>
            </div>

            {canManageSettings ? (
              <button type="submit" disabled={savingSettings} className="btn-brand">
                {savingSettings ? 'جارٍ الحفظ…' : 'حفظ إعدادات المساعد'}
              </button>
            ) : (
              <p className="text-xs text-slate-500">تعديل إعدادات المتجر متاح للمالك أو مدير المحل فقط.</p>
            )}
          </form>
        </section>
      </div>

      {/* سجل عمليات المساعد الذكي */}
      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-navy-900">سجل المبيعات المدارة بالذكاء الاصطناعي</h3>
          <span className="text-xs text-slate-500 tabular-nums">{logs.length} عملية</span>
        </div>

        {logs.length === 0 ? (
          <Empty text="لا توجد عمليات منفذة عبر المساعد الذكي بعد." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start font-bold">الجملة المذكورة</th>
                  <th className="px-3 py-2.5 text-start font-bold">النتيجة</th>
                  <th className="px-3 py-2.5 text-start font-bold">الحالة</th>
                  <th className="px-3 py-2.5 text-start font-bold">الإجمالي</th>
                  <th className="px-3 py-2.5 text-start font-bold">التوقيت</th>
                  <th className="px-3 py-2.5 text-start font-bold">الفاتورة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.slice(0, 30).map((log) => {
                  const linkedSale = log.saleId ? salesById.get(log.saleId) : undefined
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-semibold text-navy-900">
                        <div>«{log.transcript}»</div>
                        {log.matchedRulePhrase && (
                          <div className="text-xs font-normal text-slate-500">أمر مطابق: {log.matchedRulePhrase}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        <div>{log.summary}</div>
                        {log.error && <div className="text-xs text-rose-600">{log.error}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`text-xs font-bold ${
                          log.status === 'executed'
                            ? 'text-brand-600'
                            : log.status === 'preview'
                              ? 'text-amber-700'
                              : 'text-rose-600'
                        }`}>
                          {log.status === 'executed' ? 'نُفِّذ تلقائياً' : log.status === 'preview' ? 'معاينة' : 'تعذّر'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-bold tabular-nums text-navy-900">
                        {typeof log.total === 'number' ? formatMoney(log.total, store.currency) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500 tabular-nums">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-3 py-2.5">
                        {linkedSale ? (
                          <button
                            type="button"
                            className="text-xs font-bold text-navy-700 hover:underline"
                            dir="ltr"
                            onClick={() => setInvoice({ type: 'sale', doc: linkedSale })}
                          >
                            S-{String(linkedSale.number).padStart(4, '0')}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {log.saleNumber ? `S-${String(log.saleNumber).padStart(4, '0')}` : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}
