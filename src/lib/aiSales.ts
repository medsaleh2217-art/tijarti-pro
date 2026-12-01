import { r2 } from './calc'
import type { SaleInput } from './ops'
import type { AiSalesRule, AiSalesSettings, Party, Product, WithId } from './types'

export const DEFAULT_AI_SALES_SETTINGS: AiSalesSettings = {
  enabled: true,
  autoExecute: true,
  triggerPrefix: 'تم بيع',
  defaultCustomerName: 'زبون مباشر',
  requireTriggerPhrase: false,
  voiceFeedback: true,
}

export interface ParsedAiItem {
  productId?: string
  productName?: string
  qty: number
  qtyExplicit?: boolean
  unitPrice?: number
  priceMode?: 'unit' | 'total' | 'catalog' | string
  priceExplicit?: boolean
}

export interface ParsedAiSaleResponse {
  matched: boolean
  summaryArabic?: string
  method?: 'cash' | 'credit' | 'partial' | string
  methodExplicit?: boolean
  discount?: number
  paid?: number
  paidExplicit?: boolean
  customerId?: string
  customerName?: string
  customerExplicit?: boolean
  customerPhone?: string
  items?: ParsedAiItem[]
  warnings?: string[]
}

export interface ResolvedAiItem {
  productId: string
  productName: string
  unit: string
  qty: number
  price: number
  availableQty: number
  lineTotal: number
}

export interface ResolvedAiProposal {
  canAutoExecute: boolean
  warnings: string[]
  saleInput: SaleInput | null
  previewItems: ResolvedAiItem[]
  customerId?: string
  customerName: string
  customerPhone?: string
  method: 'cash' | 'credit' | 'partial'
  discount: number
  paid: number
  total: number
  summary: string
}

export type ClarificationStep = 'product' | 'qty' | 'price' | 'method' | 'paid' | 'customer'

export interface DraftItem {
  productId: string
  productName: string
  unit: string
  catalogPrice: number
  availableQty: number
  qty: number
  qtyExplicit: boolean
  unitPrice: number
  priceExplicit: boolean
}

export interface AiSaleDraft {
  originalTranscript: string
  transcriptHistory: string[]
  matchedRulePhrase?: string
  items: DraftItem[]
  method: 'cash' | 'credit' | 'partial'
  methodExplicit: boolean
  discount: number
  paid: number
  paidExplicit: boolean
  customerId?: string
  customerName: string
  customerExplicit: boolean
  customerPhone?: string
  warnings: string[]
}

export interface ClarificationPrompt {
  step: ClarificationStep
  itemIndex?: number
  question: string
  spokenQuestion: string
  quickReplies: string[]
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

export function normalizeArabicText(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

export function mergeAiSalesSettings(raw?: Partial<AiSalesSettings> | null): AiSalesSettings {
  return {
    enabled: raw?.enabled ?? DEFAULT_AI_SALES_SETTINGS.enabled,
    autoExecute: raw?.autoExecute ?? DEFAULT_AI_SALES_SETTINGS.autoExecute,
    triggerPrefix: (raw?.triggerPrefix ?? DEFAULT_AI_SALES_SETTINGS.triggerPrefix).trim() || DEFAULT_AI_SALES_SETTINGS.triggerPrefix,
    defaultCustomerName: (raw?.defaultCustomerName ?? DEFAULT_AI_SALES_SETTINGS.defaultCustomerName).trim() || DEFAULT_AI_SALES_SETTINGS.defaultCustomerName,
    requireTriggerPhrase: raw?.requireTriggerPhrase ?? DEFAULT_AI_SALES_SETTINGS.requireTriggerPhrase,
    voiceFeedback: raw?.voiceFeedback ?? DEFAULT_AI_SALES_SETTINGS.voiceFeedback,
  }
}

export function matchSavedRule(
  transcript: string,
  rules: WithId<AiSalesRule>[],
  settings?: Partial<AiSalesSettings> | null,
): { matchedRule: WithId<AiSalesRule> | null; triggerFound: boolean; strippedText: string } {
  const normTranscript = normalizeArabicText(transcript)
  const merged = mergeAiSalesSettings(settings)
  const activeRules = [...rules]
    .filter((r) => r.active && r.phrase.trim().length > 0)
    .sort((a, b) => b.phrase.trim().length - a.phrase.trim().length)

  for (const rule of activeRules) {
    const normPhrase = normalizeArabicText(rule.phrase)
    if (normPhrase && normTranscript.includes(normPhrase)) {
      const idx = normTranscript.indexOf(normPhrase)
      const strippedText = `${normTranscript.slice(0, idx)} ${normTranscript.slice(idx + normPhrase.length)}`.trim()
      return { matchedRule: rule, triggerFound: true, strippedText }
    }
  }

  const normPrefix = normalizeArabicText(merged.triggerPrefix)
  if (normPrefix && normTranscript.includes(normPrefix)) {
    const idx = normTranscript.indexOf(normPrefix)
    const strippedText = `${normTranscript.slice(0, idx)} ${normTranscript.slice(idx + normPrefix.length)}`.trim()
    return { matchedRule: null, triggerFound: true, strippedText }
  }

  return { matchedRule: null, triggerFound: false, strippedText: normTranscript }
}

const PRESET_FILLERS = new Set(['الان', 'فورا', 'حالا', 'سريعا', 'نقدا', 'كاش'])

export function tryMatchExactPresetRule({
  transcript,
  rules,
  products,
  customers,
  settings,
}: {
  transcript: string
  rules: WithId<AiSalesRule>[]
  products: WithId<Product>[]
  customers: WithId<Party>[]
  settings: AiSalesSettings
}): AiSaleDraft | null {
  const { matchedRule, strippedText } = matchSavedRule(transcript, rules, settings)
  if (!matchedRule || matchedRule.mode !== 'preset_sale' || !matchedRule.defaultProductId) {
    return null
  }
  const tokens = strippedText
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
  if (tokens.some((t) => !PRESET_FILLERS.has(t))) {
    return null
  }

  const draft = createDraftFromAiResponse({
    transcript,
    parsed: {
      matched: true,
      method: matchedRule.defaultMethod ?? 'cash',
      methodExplicit: true,
      items: [],
    },
    matchedRule,
    products,
    customers,
    settings,
  })
  return draft.items.length > 0 ? draft : null
}

const WORD_VALUES: Record<string, number> = {
  ربع: 0.25,
  نصف: 0.5,
  نص: 0.5,
  واحد: 1,
  واحده: 1,
  وحده: 1,
  اثنان: 2,
  اثنين: 2,
  اثنتان: 2,
  اثنتين: 2,
  تنتين: 2,
  ثنتين: 2,
  علبتين: 2,
  بواطتين: 2,
  حبتين: 2,
  قطعتين: 2,
  زوج: 2,
  زوز: 2,
  جوج: 2,
  ثلاث: 3,
  ثلاثه: 3,
  تلات: 3,
  تلاته: 3,
  اربع: 4,
  اربعه: 4,
  خمس: 5,
  خمسه: 5,
  ست: 6,
  سته: 6,
  سبع: 7,
  سبعه: 7,
  ثمان: 8,
  ثماني: 8,
  ثمانيه: 8,
  تمان: 8,
  تماني: 8,
  تمانيه: 8,
  تسع: 9,
  تسعه: 9,
  عشر: 10,
  عشره: 10,
  احدعشر: 11,
  حدعش: 11,
  اتنعش: 12,
  اثنعشر: 12,
  عشرين: 20,
  ثلاثين: 30,
  تلاتين: 30,
  اربعين: 40,
  خمسين: 50,
  ستين: 60,
  سبعين: 70,
  ثمانين: 80,
  تمانين: 80,
  تسعين: 90,
  ميه: 100,
  مائه: 100,
  مئتين: 200,
  مائتين: 200,
  ميتين: 200,
  ثلاثميه: 300,
  ثلاثمائه: 300,
  تلاتميه: 300,
  تلاتمائه: 300,
  اربعميه: 400,
  اربعمائه: 400,
  خمسميه: 500,
  خمسمائه: 500,
  خمسمايه: 500,
  ستميه: 600,
  ستمائه: 600,
  سبعميه: 700,
  سبعمائه: 700,
  ثمانميه: 800,
  ثمانمائه: 800,
  تمانميه: 800,
  تسعميه: 900,
  تسعمائه: 900,
  الف: 1000,
  الفين: 2000,
}

export function parseArabicNumber(raw: string): number | null {
  const norm = normalizeArabicText(raw)
  if (!norm) return null

  const digitMatch = norm.match(/\d+(?:[.,]\d+)?/)
  if (digitMatch) {
    const val = Number(digitMatch[0].replace(',', '.'))
    if (Number.isFinite(val)) return r2(val)
  }

  const cleaned = norm
    .replace(/^(بـ|ب|بسعر|سعر|حوالي|كميه|عطيني|عندنا|فيه)\s+/g, '')
    .replace(/\s+(اوقيه|اوقيات|mru|um|علب|علبه|بواط|بواطه|بواطات|حبه|حبات|قطعه|قطع|للكل|كامل|اجمالي)$/g, '')
    .trim()

  if (cleaned in WORD_VALUES) return WORD_VALUES[cleaned]

  // مركبات بسيطة مثل "خمس مائه" أو "تلات الاف" أو "الف وخمسمائه"
  const tokens = cleaned
    .split(/\s+و?|\s+/)
    .filter(Boolean)
    .map((t) => (t.startsWith('و') && (t.slice(1) in WORD_VALUES || t.slice(1) === 'الاف') ? t.slice(1) : t))

  if (tokens.length === 2 && tokens[0] in WORD_VALUES && (tokens[1] === 'مائه' || tokens[1] === 'ميه' || tokens[1] === 'مايه')) {
    return WORD_VALUES[tokens[0]] * 100
  }
  if (tokens.length === 2 && tokens[0] in WORD_VALUES && (tokens[1] === 'الاف' || tokens[1] === 'اف')) {
    return WORD_VALUES[tokens[0]] * 1000
  }
  if (tokens.length > 0 && tokens.every((t) => t in WORD_VALUES)) {
    const total = tokens.reduce((sum, t) => sum + WORD_VALUES[t], 0)
    if (total > 0) return r2(total)
  }

  return null
}

const HASSANIYA_SYNONYMS: Array<[string, string]> = [
  ['اتاي', 'شاي'],
  ['تاي', 'شاي'],
  ['بواطه', 'علبه'],
  ['بواط', 'علبه'],
  ['شكاره', 'كيس'],
  ['خنشه', 'كيس'],
  ['قرعه', 'زجاجه'],
  ['طرف', 'قطعه'],
]

function normalizePhoneticArabic(raw: string): string {
  let s = normalizeArabicText(raw)
    .replace(/[گڭق]/g, 'ك')
    .replace(/[ذد]/g, 'د')
    .replace(/[ظض]/g, 'ض')
    .replace(/[ثت]/g, 'ت')
    .replace(/^(ال)/g, '')
    .replace(/\s+ال/g, ' ')
    .trim()
  for (const [from, to] of HASSANIYA_SYNONYMS) {
    s = s.replace(new RegExp(`(^|\\s)${from}(\\s|$)`, 'g'), `$1${to}$2`)
  }
  return s.replace(/\s+/g, ' ').trim()
}

function bigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0
  const bigrams = (str: string) => {
    const map = new Map<string, number>()
    for (let i = 0; i < str.length - 1; i++) {
      const bg = str.slice(i, i + 2)
      map.set(bg, (map.get(bg) ?? 0) + 1)
    }
    return map
  }
  const mapA = bigrams(a)
  const mapB = bigrams(b)
  let matches = 0
  for (const [bg, countA] of mapA.entries()) {
    const countB = mapB.get(bg) ?? 0
    matches += Math.min(countA, countB)
  }
  return (2 * matches) / (a.length - 1 + (b.length - 1))
}

function findMatchingProduct(
  item: ParsedAiItem,
  products: WithId<Product>[],
): WithId<Product> | undefined {
  if (item.productId) {
    const exactId = products.find((p) => p.id === item.productId)
    if (exactId) return exactId
  }
  const needle = normalizeArabicText(item.productName ?? '')
  if (!needle) return undefined

  const exact = products.find((p) => normalizeArabicText(p.name) === needle)
  if (exact) return exact

  const incl = products.find(
    (p) => normalizeArabicText(p.name).includes(needle) || needle.includes(normalizeArabicText(p.name)),
  )
  if (incl) return incl

  // مطابقة متساهلة باللهجة الحسانية والتقارب الصوتي
  const phonNeedle = normalizePhoneticArabic(needle)
  const phonWords = phonNeedle.split(/\s+/).filter((w) => w.length >= 2)
  let bestProd: WithId<Product> | undefined
  let bestScore = 0
  for (const p of products) {
    const phonProd = normalizePhoneticArabic(p.name)
    if (phonProd === phonNeedle || phonProd.includes(phonNeedle) || phonNeedle.includes(phonProd)) {
      return p
    }
    const sim = bigramSimilarity(phonNeedle, phonProd)
    const prodWords = phonProd.split(/\s+/).filter((w) => w.length >= 2)
    let wordHits = 0
    for (const pw of phonWords) {
      if (prodWords.some((w) => w === pw || w.includes(pw) || pw.includes(w) || bigramSimilarity(pw, w) >= 0.72)) {
        wordHits += 1
      }
    }
    const wordScore = phonWords.length > 0 ? wordHits / phonWords.length : 0
    const combined = Math.max(sim, wordScore * 0.9)
    if (combined > bestScore) {
      bestScore = combined
      bestProd = p
    }
  }
  return bestScore >= 0.58 ? bestProd : undefined
}

function findMatchingCustomer(
  customerId: string | undefined,
  customerName: string,
  customers: WithId<Party>[],
): WithId<Party> | undefined {
  if (customerId) {
    const byId = customers.find((c) => c.id === customerId)
    if (byId) return byId
  }
  const needle = normalizeArabicText(customerName)
  if (!needle) return undefined
  return (
    customers.find((c) => normalizeArabicText(c.name) === needle) ??
    customers.find((c) => normalizeArabicText(c.name).includes(needle))
  )
}

export function createDraftFromAiResponse({
  transcript,
  parsed,
  matchedRule,
  products,
  customers,
  settings,
}: {
  transcript: string
  parsed: ParsedAiSaleResponse
  matchedRule: WithId<AiSalesRule> | null
  products: WithId<Product>[]
  customers: WithId<Party>[]
  settings: AiSalesSettings
}): AiSaleDraft {
  const warnings: string[] = [...(parsed.warnings ?? []).filter((w) => typeof w === 'string' && w.trim())]
  const isPreset = matchedRule?.mode === 'preset_sale' && Boolean(matchedRule.defaultProductId)

  let rawItems: ParsedAiItem[] = Array.isArray(parsed.items) ? [...parsed.items] : []
  if (rawItems.length === 0 && isPreset && matchedRule?.defaultProductId) {
    rawItems = [
      {
        productId: matchedRule.defaultProductId,
        productName: matchedRule.defaultProductName,
        qty: matchedRule.defaultQty && matchedRule.defaultQty > 0 ? matchedRule.defaultQty : 1,
        qtyExplicit: true,
        unitPrice: matchedRule.defaultPrice,
        priceMode: matchedRule.defaultPrice && matchedRule.defaultPrice > 0 ? 'unit' : 'catalog',
        priceExplicit: Boolean(matchedRule.defaultPrice && matchedRule.defaultPrice > 0),
      },
    ]
  }

  const items: DraftItem[] = []
  for (const raw of rawItems) {
    const prod = findMatchingProduct(raw, products)
    if (!prod) {
      const label = (raw.productName ?? '').trim() || 'منتج غير محدد'
      warnings.push(`لم يتم العثور على المنتج "${label}" في المخزون.`)
      continue
    }

    const qty = typeof raw.qty === 'number' && Number.isFinite(raw.qty) && raw.qty > 0 ? r2(raw.qty) : 1
    const qtyExplicit = raw.qtyExplicit === true || isPreset

    let unitPrice = prod.sell
    let priceExplicit = raw.priceExplicit === true
    if (typeof raw.unitPrice === 'number' && Number.isFinite(raw.unitPrice) && raw.unitPrice >= 0 && (raw.priceExplicit || raw.priceMode !== 'catalog')) {
      unitPrice = raw.priceMode === 'total' && qty > 0 ? r2(raw.unitPrice / qty) : r2(raw.unitPrice)
      if (raw.priceExplicit === undefined) {
        priceExplicit = raw.priceMode === 'unit' || raw.priceMode === 'total'
      }
    } else if (isPreset && matchedRule?.defaultProductId === prod.id && typeof matchedRule.defaultPrice === 'number' && matchedRule.defaultPrice > 0) {
      unitPrice = r2(matchedRule.defaultPrice)
      priceExplicit = true
    }

    items.push({
      productId: prod.id,
      productName: prod.name,
      unit: prod.unit,
      catalogPrice: prod.sell,
      availableQty: prod.qty,
      qty,
      qtyExplicit,
      unitPrice,
      priceExplicit,
    })
  }

  const rawMethod = parsed.method === 'credit' || parsed.method === 'partial' || parsed.method === 'cash'
    ? parsed.method
    : matchedRule?.defaultMethod ?? 'cash'
  const method: 'cash' | 'credit' | 'partial' = rawMethod
  const methodExplicit = parsed.methodExplicit === true || Boolean(isPreset && matchedRule?.defaultMethod)

  const explicitCustName = (parsed.customerName ?? '').trim() || (matchedRule?.defaultCustomerName ?? '').trim()
  const matchedCustomer = findMatchingCustomer(parsed.customerId, explicitCustName, customers)
  const customerExplicit = parsed.customerExplicit === true || Boolean(explicitCustName)

  return {
    originalTranscript: transcript,
    transcriptHistory: [transcript],
    matchedRulePhrase: matchedRule?.phrase,
    items,
    method,
    methodExplicit,
    discount: Math.max(0, r2(Number(parsed.discount ?? 0) || 0)),
    paid: Math.max(0, r2(Number(parsed.paid ?? 0) || 0)),
    paidExplicit: parsed.paidExplicit === true,
    customerId: matchedCustomer?.id,
    customerName: matchedCustomer?.name || explicitCustName || (method === 'cash' ? settings.defaultCustomerName : ''),
    customerExplicit,
    customerPhone: parsed.customerPhone?.trim() || matchedCustomer?.phone,
    warnings,
  }
}

/**
 * تطبيق التساهل التلقائي عند انشغال التاجر:
 * يعتمد الكمية (1 عند عدم التحديد)، وسعر البيع المسجل في المخزون عند عدم ذكر السعر،
 * والدفع نقداً عند عدم ذكر طريقة دفع مختلفة — مع إبقاء التحقق من المخزون واسم الزبون للدين.
 */
export function applyLenientDefaults(draft: AiSaleDraft, defaultCustomerName = 'زبون مباشر'): AiSaleDraft {
  const items = draft.items.map((it) => ({
    ...it,
    qty: it.qty > 0 ? it.qty : 1,
    qtyExplicit: true,
    unitPrice: it.priceExplicit ? it.unitPrice : it.catalogPrice,
    priceExplicit: it.priceExplicit || it.catalogPrice > 0,
  }))
  const method = draft.methodExplicit ? draft.method : 'cash'
  return {
    ...draft,
    items,
    method,
    methodExplicit: true,
    customerName: draft.customerName.trim() || (method === 'cash' ? defaultCustomerName : ''),
  }
}

export function getNextClarification(draft: AiSaleDraft): ClarificationPrompt | null {
  if (draft.items.length === 0) {
    return {
      step: 'product',
      question: 'ما هو المنتج الذي تريد بيعه؟',
      spokenQuestion: 'ما هو المنتج؟',
      quickReplies: [],
    }
  }

  const missingQtyIdx = draft.items.findIndex((it) => !it.qtyExplicit || !(it.qty > 0) || it.qty > it.availableQty)
  if (missingQtyIdx >= 0) {
    const it = draft.items[missingQtyIdx]
    const overStock = it.qtyExplicit && it.qty > it.availableQty
    const quick = [1, 2, 3, 5]
      .filter((n) => it.availableQty <= 0 || n <= it.availableQty)
      .map((n) => String(n))
    return {
      step: 'qty',
      itemIndex: missingQtyIdx,
      question: overStock
        ? `المتوفر من ${it.productName} هو ${it.availableQty} ${it.unit} فقط. كم الكمية المطلوبة؟`
        : `كم من ${it.unit} من ${it.productName}؟`,
      spokenQuestion: `كم من ${it.unit}؟`,
      quickReplies: quick.length ? quick : ['1'],
    }
  }

  const missingPriceIdx = draft.items.findIndex((it) => !it.priceExplicit || it.unitPrice < 0)
  if (missingPriceIdx >= 0) {
    const it = draft.items[missingPriceIdx]
    const quick: string[] = []
    if (it.catalogPrice > 0) quick.push(`السعر المسجل (${it.catalogPrice})`)
    return {
      step: 'price',
      itemIndex: missingPriceIdx,
      question:
        it.catalogPrice > 0
          ? `كم سعر ${it.unit} من ${it.productName}؟ (السعر المسجل: ${it.catalogPrice})`
          : `كم سعر ${it.unit} من ${it.productName}؟`,
      spokenQuestion: 'كم سعرها؟',
      quickReplies: quick,
    }
  }

  if (!draft.methodExplicit) {
    return {
      step: 'method',
      question: 'هل البيع نقداً؟',
      spokenQuestion: 'هل نقداً؟',
      quickReplies: ['نعم، نقداً', 'بالدين', 'دفع جزئي'],
    }
  }

  const subtotal = r2(draft.items.reduce((s, it) => s + it.qty * it.unitPrice, 0))
  const total = r2(Math.max(0, subtotal - draft.discount))
  if (draft.method === 'partial' && (!draft.paidExplicit || !(draft.paid > 0 && draft.paid < total))) {
    return {
      step: 'paid',
      question: `الإجمالي ${total}. كم المبلغ المدفوع الآن؟`,
      spokenQuestion: 'كم المدفوع الآن؟',
      quickReplies: [],
    }
  }

  if ((draft.method === 'credit' || draft.method === 'partial') && !draft.customerName.trim()) {
    return {
      step: 'customer',
      question: 'ما اسم الزبون لتسجيل الباقي عليه؟',
      spokenQuestion: 'ما اسم الزبون؟',
      quickReplies: [],
    }
  }

  return null
}

/**
 * محاولة تطبيق إجابة البائع مباشرة محلياً على السؤال المطروح حالياً.
 * إذا لم تكن الإجابة واضحة وبسيطة، يُرجع { handled: false } ليمررها التطبيق للذكاء الاصطناعي بسياق المسودة.
 */
export function tryApplyDirectAnswer({
  draft,
  prompt,
  answer,
  customers,
}: {
  draft: AiSaleDraft
  prompt: ClarificationPrompt
  answer: string
  customers: WithId<Party>[]
}): { handled: boolean; nextDraft: AiSaleDraft } {
  const norm = normalizeArabicText(answer)
  const next: AiSaleDraft = {
    ...draft,
    transcriptHistory: [...draft.transcriptHistory, answer.trim()],
    items: draft.items.map((it) => ({ ...it })),
    warnings: [],
  }

  if (prompt.step === 'qty' && typeof prompt.itemIndex === 'number') {
    // إذا تضمنت الإجابة أيضاً سعراً أو طريقة دفع، اتركها للتحليل الكامل عبر Gemini ما لم تكن عدداً صرفاً
    const hasExtraHints = /(سعر|بـ|نقد|كاش|دين|اجل|جزئي)/.test(norm)
    const num = !hasExtraHints ? parseArabicNumber(answer) : null
    if (num !== null && num > 0) {
      const target = next.items[prompt.itemIndex]
      target.qty = num
      target.qtyExplicit = true
      return { handled: true, nextDraft: next }
    }
    return { handled: false, nextDraft: draft }
  }

  if (prompt.step === 'price' && typeof prompt.itemIndex === 'number') {
    const target = next.items[prompt.itemIndex]
    if (/(المسجل|العادي|نفسه|الافتراضي|كما هو|سعر المحل|سعره)/.test(norm) && target.catalogPrice > 0) {
      target.unitPrice = target.catalogPrice
      target.priceExplicit = true
      return { handled: true, nextDraft: next }
    }
    const hasExtraMethod = /(نقد|كاش|توك|خالص|دين|كريدي|سلف|اجل|جزئي)/.test(norm)
    const isTotalPhrase = /(للكل|اجمالي|مجموع|كلهم|كامل)/.test(norm)
    const num = !hasExtraMethod ? parseArabicNumber(answer) : null
    if (num !== null && num >= 0) {
      target.unitPrice = isTotalPhrase && target.qty > 0 ? r2(num / target.qty) : num
      target.priceExplicit = true
      return { handled: true, nextDraft: next }
    }
    return { handled: false, nextDraft: draft }
  }

  if (prompt.step === 'method') {
    if (/^(نعم|ايه|ايوه|ايوا|اه|اجل|صح|تمام|اكيد|موافق|واخا|مريكل|مريقل|صافي)/.test(norm) || /(نقدا|نقد|كاش|بالكاش|بلكاش|حاضر|خالص|خلص|توك|فوري)/.test(norm)) {
      next.method = 'cash'
      next.methodExplicit = true
      return { handled: true, nextDraft: next }
    }
    if (/(بالدين|دين|كريدي|كريدى|سلف|اجل|علي الحساب|عل الحساب|ما خلص|ما دفع|فذمته|من بعد)/.test(norm) || /^(لا|لالا|ماهو كاش)(\s|$)/.test(norm)) {
      next.method = 'credit'
      next.methodExplicit = true
      if (!next.customerExplicit) next.customerName = ''
      return { handled: true, nextDraft: next }
    }
    if (/(جزئي|بعض|دفعه|عربون|تسبيق|دفع شوي|جزء)/.test(norm)) {
      next.method = 'partial'
      next.methodExplicit = true
      if (!next.customerExplicit) next.customerName = ''
      return { handled: true, nextDraft: next }
    }
    return { handled: false, nextDraft: draft }
  }

  if (prompt.step === 'paid') {
    const num = parseArabicNumber(answer)
    if (num !== null && num > 0) {
      next.paid = num
      next.paidExplicit = true
      return { handled: true, nextDraft: next }
    }
    return { handled: false, nextDraft: draft }
  }

  if (prompt.step === 'customer') {
    const cleanName = answer.trim()
    if (cleanName.length >= 2) {
      const matched = findMatchingCustomer(undefined, cleanName, customers)
      next.customerId = matched?.id
      next.customerName = matched?.name || cleanName
      next.customerExplicit = true
      if (matched?.phone) next.customerPhone = matched.phone
      return { handled: true, nextDraft: next }
    }
    return { handled: false, nextDraft: draft }
  }

  return { handled: false, nextDraft: draft }
}

export function mergeDraftWithAiFollowUp({
  draft,
  prompt,
  parsed,
  products,
  customers,
  settings,
  answer,
}: {
  draft: AiSaleDraft
  prompt: ClarificationPrompt
  parsed: ParsedAiSaleResponse
  products: WithId<Product>[]
  customers: WithId<Party>[]
  settings: AiSalesSettings
  answer: string
}): AiSaleDraft {
  const targetDraftItem =
    typeof prompt.itemIndex === 'number' ? draft.items[prompt.itemIndex] : draft.items[0]

  const normalizedParsed: ParsedAiSaleResponse =
    prompt.step !== 'product' && targetDraftItem && Array.isArray(parsed.items)
      ? {
          ...parsed,
          items: parsed.items.map((it, idx) =>
            idx === 0 && !it.productId && !(it.productName ?? '').trim()
              ? { ...it, productId: targetDraftItem.productId, productName: targetDraftItem.productName }
              : it,
          ),
        }
      : parsed

  const fresh = createDraftFromAiResponse({
    transcript: answer,
    parsed: normalizedParsed,
    matchedRule: null,
    products,
    customers,
    settings,
  })

  if (prompt.step === 'product') {
    return {
      ...fresh,
      originalTranscript: draft.originalTranscript,
      transcriptHistory: [...draft.transcriptHistory, answer.trim()],
      matchedRulePhrase: draft.matchedRulePhrase,
      method: fresh.methodExplicit ? fresh.method : draft.method,
      methodExplicit: fresh.methodExplicit || draft.methodExplicit,
      customerId: fresh.customerExplicit ? fresh.customerId : draft.customerId,
      customerName: fresh.customerExplicit ? fresh.customerName : draft.customerName,
      customerExplicit: fresh.customerExplicit || draft.customerExplicit,
    }
  }

  const nextItems = draft.items.map((existing, idx) => {
    const updated =
      fresh.items.find((f) => f.productId === existing.productId) ??
      (fresh.items.length === 1 && idx === (prompt.itemIndex ?? 0) ? fresh.items[0] : undefined)
    if (!updated) return existing
    return {
      ...existing,
      qty: updated.qtyExplicit ? updated.qty : existing.qty,
      qtyExplicit: updated.qtyExplicit || existing.qtyExplicit,
      unitPrice: updated.priceExplicit ? updated.unitPrice : existing.unitPrice,
      priceExplicit: updated.priceExplicit || existing.priceExplicit,
    }
  })

  const nextMethod = fresh.methodExplicit ? fresh.method : draft.method
  const nextMethodExplicit = fresh.methodExplicit || draft.methodExplicit
  const nextCustomerExplicit = fresh.customerExplicit || draft.customerExplicit
  const nextCustomerName = fresh.customerExplicit
    ? fresh.customerName
    : nextMethod === 'cash'
      ? draft.customerName || settings.defaultCustomerName
      : draft.customerExplicit
        ? draft.customerName
        : ''

  return {
    ...draft,
    transcriptHistory: [...draft.transcriptHistory, answer.trim()],
    items: nextItems,
    method: nextMethod,
    methodExplicit: nextMethodExplicit,
    paid: fresh.paidExplicit ? fresh.paid : draft.paid,
    paidExplicit: fresh.paidExplicit || draft.paidExplicit,
    customerId: fresh.customerExplicit ? fresh.customerId : draft.customerId,
    customerName: nextCustomerName,
    customerExplicit: nextCustomerExplicit,
    customerPhone: fresh.customerPhone || draft.customerPhone,
    warnings: fresh.warnings,
  }
}

export function draftToSaleProposal({
  draft,
  settings,
}: {
  draft: AiSaleDraft
  settings: AiSalesSettings
}): ResolvedAiProposal {
  const warnings: string[] = [...draft.warnings]
  const previewItems: ResolvedAiItem[] = draft.items.map((it) => ({
    productId: it.productId,
    productName: it.productName,
    unit: it.unit,
    qty: it.qty,
    price: it.unitPrice,
    availableQty: it.availableQty,
    lineTotal: r2(it.qty * it.unitPrice),
  }))

  for (const it of previewItems) {
    if (!(it.qty > 0)) warnings.push(`الكمية غير صالحة للمنتج "${it.productName}".`)
    else if (it.availableQty < it.qty) {
      warnings.push(`الكمية المتوفرة من "${it.productName}" (${it.availableQty}) أقل من المطلوب (${it.qty}).`)
    }
  }

  const subtotal = r2(previewItems.reduce((sum, it) => sum + it.lineTotal, 0))
  const discount = Math.min(Math.max(0, draft.discount), subtotal)
  const total = r2(subtotal - discount)
  const paid = draft.method === 'cash' ? total : draft.method === 'credit' ? 0 : Math.min(draft.paid, total)

  if (draft.method === 'partial' && !(paid > 0 && paid < total)) {
    warnings.push('البيع الجزئي يتطلب تحديد مبلغ مدفوع أكبر من 0 وأقل من الإجمالي.')
  }

  const customerName = draft.customerName.trim() || (draft.method === 'cash' ? settings.defaultCustomerName : '')
  if (draft.method !== 'cash' && !customerName) {
    warnings.push('البيع بالدين أو الدفع الجزئي يتطلب ذكر اسم الزبون.')
  }

  const nextQuestion = getNextClarification(draft)
  const stockProblem = previewItems.some((it) => it.availableQty < it.qty || !(it.qty > 0))
  const canAutoExecute =
    settings.autoExecute &&
    nextQuestion === null &&
    previewItems.length > 0 &&
    !stockProblem &&
    warnings.length === 0 &&
    Boolean(customerName)

  const saleInput: SaleInput | null =
    previewItems.length > 0 && !stockProblem && (draft.method === 'cash' || Boolean(customerName))
      ? {
          items: previewItems.map((it) => ({ productId: it.productId, qty: it.qty, price: it.price })),
          discount,
          method: draft.method,
          paid,
          customer: {
            ...(draft.customerId ? { id: draft.customerId } : {}),
            name: customerName || settings.defaultCustomerName,
            ...(draft.customerPhone ? { phone: draft.customerPhone } : {}),
            saveToCustomers: draft.customerExplicit && !draft.customerId,
          },
        }
      : null

  const summary = previewItems.length
    ? `بيع ${previewItems.map((i) => `${i.qty} ${i.unit} من ${i.productName}`).join('، ')}`
    : 'لم تكتمل بيانات البيع'

  return {
    canAutoExecute,
    warnings,
    saleInput,
    previewItems,
    customerId: draft.customerId,
    customerName: customerName || settings.defaultCustomerName,
    customerPhone: draft.customerPhone,
    method: draft.method,
    discount,
    paid,
    total,
    summary,
  }
}

export function resolveAiSaleProposal({
  parsed,
  matchedRule,
  products,
  customers,
  settings,
}: {
  parsed: ParsedAiSaleResponse
  matchedRule: WithId<AiSalesRule> | null
  products: WithId<Product>[]
  customers: WithId<Party>[]
  settings: AiSalesSettings
}): ResolvedAiProposal {
  const draft = createDraftFromAiResponse({
    transcript: '',
    parsed: {
      ...parsed,
      methodExplicit: parsed.methodExplicit ?? true,
      items: (parsed.items ?? []).map((it) => ({
        ...it,
        qtyExplicit: it.qtyExplicit ?? true,
        priceExplicit: it.priceExplicit ?? true,
      })),
    },
    matchedRule,
    products,
    customers,
    settings,
  })
  return draftToSaleProposal({ draft, settings })
}
