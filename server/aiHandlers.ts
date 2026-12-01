import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http'
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai'

export interface AiRouteResult {
  status: number
  data: Record<string, unknown>
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return null
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })
}

function isTransientGeminiError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err || '')).toLowerCase()
  return (
    raw.includes('503') ||
    raw.includes('unavailable') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('429') ||
    raw.includes('resource_exhausted') ||
    raw.includes('rate limit')
  )
}

function isRateLimitOrModelError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err || '')).toLowerCase()
  return (
    raw.includes('429') ||
    raw.includes('resource_exhausted') ||
    raw.includes('quota') ||
    raw.includes('503') ||
    raw.includes('unavailable') ||
    raw.includes('not_found') ||
    raw.includes('404')
  )
}

function extractRetryDelaySeconds(err: unknown): number | undefined {
  const raw = err instanceof Error ? err.message : String(err || '')
  const match = raw.match(/retry(?:\s+in|Delay["':\s]+)(\d+(?:\.\d+)?)\s*s/i)
  if (!match) return undefined
  const secs = Math.ceil(Number(match[1]))
  return Number.isFinite(secs) && secs > 0 ? secs : undefined
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      const retrySecs = extractRetryDelaySeconds(err)
      // لا ننتظر طويلاً داخل طلب HTTP إذا طلب الخادم تأخيراً أكبر من 4 ثوانٍ، بل نسمح بالانتقال للنموذج الاحتياطي فوراً
      const waitMs = retrySecs && retrySecs <= 4 ? retrySecs * 1000 : 750 * (attempt + 1)
      if (attempt < maxRetries && isTransientGeminiError(err) && (!retrySecs || retrySecs <= 4)) {
        await new Promise((r) => setTimeout(r, waitMs))
        continue
      }
      throw err
    }
  }
  throw lastErr
}

async function callWithModelFallback<T>(
  models: string[],
  runModel: (model: string) => Promise<T>,
): Promise<T> {
  let lastErr: unknown
  for (let i = 0; i < models.length; i++) {
    const model = models[i]
    try {
      return await withGeminiRetry(() => runModel(model), i === 0 ? 1 : 0)
    } catch (err) {
      lastErr = err
      if (i < models.length - 1 && isRateLimitOrModelError(err)) {
        continue
      }
      throw err
    }
  }
  throw lastErr
}

function mapGeminiError(err: unknown): { status: number; message: string; retryAfterSeconds?: number } {
  const raw = err instanceof Error ? err.message : String(err || 'خطأ غير متوقع')
  const lower = raw.toLowerCase()
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('401')) {
    return {
      status: 403,
      message: 'تعذر التحقق من مفتاح Gemini API. يرجى التحقق من المفتاح في إعدادات الخادم.',
    }
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    const retryAfterSeconds = extractRetryDelaySeconds(err)
    return {
      status: 429,
      retryAfterSeconds,
      message: retryAfterSeconds
        ? `تم بلوغ حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. انتظر ${retryAfterSeconds} ثانية ثم أعد المحاولة، أو فعّل مفتاحاً مدفوعاً لزيادة الحصة.`
        : 'تم بلوغ حد الطلبات المؤقت لخدمة الذكاء الاصطناعي. انتظر قليلاً ثم أعد المحاولة، أو فعّل مفتاحاً مدفوعاً لزيادة الحصة.',
    }
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message: 'خدمة الذكاء الاصطناعي تشهد ضغطاً مؤقتاً الآن. يرجى إعادة المحاولة بعد لحظات.',
    }
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'النموذج المطلوب غير متاح حالياً.',
    }
  }
  return {
    status: 500,
    message: raw || 'تعذر معالجة الطلب بواسطة الذكاء الاصطناعي.',
  }
}

function normalizeForMatch(s: string): string {
  return s
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
}

interface CatalogProductPayload {
  id: string
  name: string
  unit: string
  sell: number
  qty: number
  sku?: string
  barcode?: string
}

interface CatalogCustomerPayload {
  id: string
  name: string
  phone?: string
}

interface SavedRulePayload {
  phrase: string
  label?: string
  mode: 'smart_parse' | 'preset_sale'
  defaultProductId?: string
  defaultProductName?: string
  defaultQty?: number
  defaultPrice?: number
  defaultCustomerName?: string
  defaultMethod?: 'cash' | 'credit' | 'partial'
}

const ARABIC_STOP_WORDS = new Set([
  'من', 'في', 'على', 'عن', 'الى', 'مع', 'تم', 'بيع', 'شراء', 'سعر', 'بسعر',
  'بعنا', 'عطيت', 'عطينا', 'مشات', 'سجل', 'قيد', 'خوذ',
  'نقدا', 'نقد', 'كاش', 'توك', 'خالص', 'خلص', 'مريكل', 'بالدين', 'دين', 'كريدي', 'سلف', 'اجل', 'جزئي', 'للكل', 'فورا', 'الان',
  'علبه', 'علب', 'بواط', 'بواطه', 'بواطات', 'حبه', 'حبات', 'قطعه', 'قطع', 'كيس', 'شكاره', 'كيلو', 'لتر', 'متر',
  'اوقيه', 'اوقيات',
])

const HASSANIYA_TOKEN_SYNONYMS: Record<string, string[]> = {
  اتاي: ['شاي', 'اتاي'],
  تاي: ['شاي', 'اتاي'],
  شاي: ['اتاي', 'تاي', 'شاي'],
  بواطه: ['علبه', 'بواطه'],
  بواط: ['علبه', 'بواط'],
  شكاره: ['كيس', 'شكاره'],
  خنشه: ['كيس', 'خنشه'],
  قرعه: ['زجاجه', 'قرعه'],
}

function stripAl(word: string): string {
  return word.length > 3 && word.startsWith('ال') ? word.slice(2) : word
}

function normalizePhoneticWord(w: string): string {
  return w.replace(/[گڭق]/g, 'ك').replace(/[ذد]/g, 'د').replace(/[ظض]/g, 'ض').replace(/[ثت]/g, 'ت')
}

function tokenizeArabic(s: string): string[] {
  const base = normalizeForMatch(s)
    .split(/[\s،,.;:!?()]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !ARABIC_STOP_WORDS.has(t))
  const expanded = new Set<string>()
  for (const tok of base) {
    expanded.add(tok)
    const bare = stripAl(tok)
    expanded.add(bare)
    const syns = HASSANIYA_TOKEN_SYNONYMS[bare]
    if (syns) syns.forEach((syn) => expanded.add(syn))
  }
  return [...expanded]
}

function selectRelevantProducts(
  products: CatalogProductPayload[],
  transcript: string,
  pendingIds: Set<string>,
  limit = 60,
): CatalogProductPayload[] {
  if (products.length <= limit) return products
  const normText = normalizeForMatch(transcript)
  const tokens = tokenizeArabic(transcript)

  const scored = products.map((p) => {
    let score = pendingIds.has(p.id) ? 200 : 0
    const normName = normalizeForMatch(p.name)
    const nameWords = normName.split(/\s+/).filter(Boolean)
    if (normText.includes(normName)) score += 80
    for (const tok of tokens) {
      const bareTok = normalizePhoneticWord(stripAl(tok))
      if (nameWords.some((w) => w === tok || normalizePhoneticWord(stripAl(w)) === bareTok)) {
        score += 40
      } else if (
        bareTok.length >= 3 &&
        nameWords.some((w) => {
          const nw = normalizePhoneticWord(stripAl(w))
          return nw.includes(bareTok) || bareTok.includes(nw)
        })
      ) {
        score += 15
      }
      if (p.sku && normalizeForMatch(p.sku) === tok) score += 50
      if (p.barcode && p.barcode === tok) score += 50
    }
    return { p, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.p)
}

function selectRelevantCustomers(
  customers: CatalogCustomerPayload[],
  transcript: string,
  limit = 25,
): CatalogCustomerPayload[] {
  if (customers.length <= limit) return customers
  const normText = normalizeForMatch(transcript)
  const tokens = tokenizeArabic(transcript)
  const scored = customers.map((c) => {
    let score = 0
    const normName = normalizeForMatch(c.name)
    const nameWords = normName.split(/\s+/).filter(Boolean)
    if (normText.includes(normName)) score += 60
    for (const tok of tokens) {
      const bareTok = stripAl(tok)
      if (nameWords.some((w) => w === tok || stripAl(w) === bareTok)) score += 30
      else if (bareTok.length >= 3 && normName.includes(bareTok)) score += 10
    }
    return { c, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.c)
}

export async function processTranscribeRequest(rawBody: unknown): Promise<AiRouteResult> {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      status: 503,
      data: {
        error: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم. يرجى ضبطه في متغيرات البيئة (Environment Variables).',
      },
    }
  }

  const body = (rawBody ?? {}) as {
    audioBase64?: unknown
    mimeType?: unknown
    productNames?: unknown
    pendingStep?: unknown
  }
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : ''
  const mimeType = typeof body.mimeType === 'string' && body.mimeType.startsWith('audio/')
    ? body.mimeType.split(';')[0]
    : 'audio/webm'
  const productHints = Array.isArray(body.productNames)
    ? body.productNames
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .slice(0, 50)
        .map((x) => x.trim().slice(0, 80))
    : []
  const pendingStep = typeof body.pendingStep === 'string' ? body.pendingStep.trim().slice(0, 30) : ''

  if (!audioBase64 || audioBase64.length > 7_000_000) {
    return { status: 400, data: { error: 'بيانات الصوت غير صالحة أو كبيرة جداً.' } }
  }

  const transcribePrompt = [
    'فرّغ الكلام الرئيسي في هذا التسجيل الصوتي بدقة وأعد النص العربي فقط بدون أي شرح أو أقواس.',
    'المتحدث تاجر يتكلم باللهجة الحسانية الموريتانية أو العربية الفصحى، وقد يكون الصوت في محل مزدحم مع ضوضاء خلفية أو صوت عالٍ أو حديث سريع.',
    'افهم مفردات الحسانية مثل: أتاي/شاي، بواطة/علبة، شكارة/خنشة، قرعة، زوز/جوج، تلاتة، تمانية، مية/خمسماية/ألف أوقية، بعنا/عطينا/مشات، توك/خالص/كاش، كريدي/سلف، مريكل/واخا.',
    pendingStep ? `السياق الحالي هو إجابة قصيرة عن: ${pendingStep}.` : '',
    productHints.length ? `أسماء منتجات المتجر المحتملة لتجنب أخطاء السمع: ${productHints.join('، ')}.` : '',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    const response = await callWithModelFallback(
      ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
      (model) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              { inlineData: { mimeType, data: audioBase64 } },
              { text: transcribePrompt },
            ],
          },
        }),
    )
    const text = (response.text ?? '').trim()
    if (!text) {
      return { status: 422, data: { error: 'لم يتم التعرف على كلام واضح في التسجيل.' } }
    }
    return { status: 200, data: { text } }
  } catch (err) {
    const mapped = mapGeminiError(err)
    return {
      status: mapped.status,
      data: {
        error: mapped.message,
        ...(mapped.retryAfterSeconds ? { retryAfterSeconds: mapped.retryAfterSeconds } : {}),
      },
    }
  }
}

export async function processParseSaleRequest(rawBody: unknown): Promise<AiRouteResult> {
  const ai = getGeminiClient()
  if (!ai) {
    return {
      status: 503,
      data: {
        error: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم. يرجى ضبطه في متغيرات البيئة (Environment Variables).',
      },
    }
  }

  const body = (rawBody ?? {}) as {
    transcript?: unknown
    currency?: unknown
    triggerPrefix?: unknown
    defaultCustomerName?: unknown
    products?: unknown
    customers?: unknown
    savedRules?: unknown
    pendingStep?: unknown
    pendingDraft?: unknown
  }

  const transcript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 1000) : ''
  if (!transcript) {
    return { status: 400, data: { error: 'أدخل أو انطق جملة البيع أولاً.' } }
  }

  const currency = typeof body.currency === 'string' ? body.currency.slice(0, 10) : 'MRU'
  const triggerPrefix = typeof body.triggerPrefix === 'string' ? body.triggerPrefix.slice(0, 120) : 'تم بيع'
  const defaultCustomerName = typeof body.defaultCustomerName === 'string' ? body.defaultCustomerName.slice(0, 120) : 'زبون مباشر'
  const pendingStep = typeof body.pendingStep === 'string' ? body.pendingStep.slice(0, 30) : ''
  const pendingDraft = body.pendingDraft && typeof body.pendingDraft === 'object' ? body.pendingDraft : null

  const rawProducts: CatalogProductPayload[] = Array.isArray(body.products)
    ? body.products.slice(0, 250).map((p) => ({
        id: String((p as CatalogProductPayload)?.id ?? ''),
        name: String((p as CatalogProductPayload)?.name ?? '').slice(0, 160),
        unit: String((p as CatalogProductPayload)?.unit ?? 'قطعة').slice(0, 30),
        sell: Number((p as CatalogProductPayload)?.sell ?? 0),
        qty: Number((p as CatalogProductPayload)?.qty ?? 0),
        sku: typeof (p as CatalogProductPayload)?.sku === 'string' ? (p as CatalogProductPayload).sku!.slice(0, 40) : undefined,
        barcode: typeof (p as CatalogProductPayload)?.barcode === 'string' ? (p as CatalogProductPayload).barcode!.slice(0, 40) : undefined,
      })).filter((p) => p.id && p.name)
    : []

  const rawCustomers: CatalogCustomerPayload[] = Array.isArray(body.customers)
    ? body.customers.slice(0, 120).map((c) => ({
        id: String((c as CatalogCustomerPayload)?.id ?? ''),
        name: String((c as CatalogCustomerPayload)?.name ?? '').slice(0, 120),
        phone: typeof (c as CatalogCustomerPayload)?.phone === 'string' ? (c as CatalogCustomerPayload).phone!.slice(0, 40) : undefined,
      })).filter((c) => c.id && c.name)
    : []

  const savedRules: SavedRulePayload[] = Array.isArray(body.savedRules)
    ? body.savedRules.slice(0, 50).map((r): SavedRulePayload => {
        const item = r as SavedRulePayload | undefined
        return {
          phrase: String(item?.phrase ?? '').slice(0, 180),
          label: typeof item?.label === 'string' ? item.label.slice(0, 80) : undefined,
          mode: item?.mode === 'preset_sale' ? 'preset_sale' : 'smart_parse',
          defaultProductId: typeof item?.defaultProductId === 'string' ? item.defaultProductId : undefined,
          defaultProductName: typeof item?.defaultProductName === 'string' ? item.defaultProductName : undefined,
          defaultQty: typeof item?.defaultQty === 'number' ? item.defaultQty : undefined,
          defaultPrice: typeof item?.defaultPrice === 'number' ? item.defaultPrice : undefined,
          defaultCustomerName: typeof item?.defaultCustomerName === 'string' ? item.defaultCustomerName : undefined,
          defaultMethod: item?.defaultMethod,
        }
      }).filter((r) => Boolean(r.phrase))
    : []

  const pendingIds = new Set<string>()
  if (pendingDraft && Array.isArray((pendingDraft as { items?: Array<{ productId?: string }> }).items)) {
    for (const it of (pendingDraft as { items: Array<{ productId?: string }> }).items) {
      if (it?.productId) pendingIds.add(String(it.productId))
    }
  }
  const products = selectRelevantProducts(rawProducts, transcript, pendingIds, 60)
  const customers = selectRelevantCustomers(rawCustomers, transcript, 25)

  const systemInstruction = [
    'أنت مساعد ذكاء اصطناعي لإدارة مبيعات Tijarti PRO. تتعامل مع تجار مشغولين يتحدثون باللهجة الحسانية الموريتانية أو الفصحى وقد توجد أخطاء سمع أو ضوضاء في النص. كن متساهلاً وذكياً في الفهم، وأعد JSON مطابقاً للمخطط فقط.',
    'قواعد اللهجة الحسانية والفصحى:',
    '1) الأرقام: واحدة/وحدة=1، علبتين/بواطتين/حبتين/زوج/زوز/جوج/تنتين=2، ثلاث/تلات/تلاتة=3، أربع=4، خمس=5، تمان/تمانية=8، حدعش=11، اتنعش=12، مية=100، ميتين=200، خمسمية/خمسماية=500، ألف=1000، نص=0.5. لا تحسب كلمات العملة (أوقية/أوقيات/MRU) كأرقام إضافية.',
    '2) المرادفات والوحدات: بواطة/بواط=علبة، شكارة/خنشة=كيس، قرعة=زجاجة، طرف=قطعة، أتاي/تاي=شاي. تجاهل كلمات التحفيز والحشو (بعنا، عطيت، عطينا، مشات، خوذ، سجل، قيد، يا خوي، دغيا) واستخلص المنتج والكمية والسعر.',
    '3) طابق المنتجات مع القائمة ([id, name, unit, sell, qty]) بتساهل مع الأخطاء الإملائية الصوتية وتقارب الحروف (گ/ڭ/ق/ك، ث/ت، ذ/د)، وأعد أقرب productId و productName من القائمة بدقة.',
    '4) qtyExplicit=true فقط عند ذكر عدد صريح أو مثنى (مثل: تلات، زوز، بواطتين، 5)؛ عند قول "علبة مسك" أو "أتاي" بدون عدد اجعل qty=1 و qtyExplicit=false.',
    '5) priceExplicit=true فقط عند ذكر سعر صريح؛ وإلا ضع unitPrice=sell من المخزون و priceMode="catalog" و priceExplicit=false.',
    '6) إذا ذُكر إجمالي الكل (مثل "للكل/كامل") فضع priceMode="total" واحسب unitPrice=الإجمالي/qty، وإلا priceMode="unit".',
    '7) طريقة الدفع: كاش/نقد/توك/حاضر/خالص/خلص/واخا/مريكل/فوري => method="cash", methodExplicit=true. كريدي/سلف/بالدين/دين/عل الحساب/ما خلص/فذمته => method="credit", methodExplicit=true. عربون/تسبيق/دفع شوي/جزئي => method="partial", methodExplicit=true. وإلا method="cash", methodExplicit=false.',
    '8) عند وجود pendingDraft و pendingStep، اعتبر الجملة إجابة مكملة للمسودة وحافظ على عناصرها المؤكدة.',
    '9) عند ذكر اسم زبون اجعل customerExplicit=true. وعند مطابقة قاعدة preset_sale طبقها مع explicit=true.',
  ].join('\n')

  const compactPayload = {
    phrase: transcript,
    currency,
    prefix: triggerPrefix,
    defaultCust: defaultCustomerName,
    ...(pendingStep ? { pendingStep } : {}),
    ...(pendingDraft ? { pendingDraft } : {}),
    ...(savedRules.length ? { rules: savedRules } : {}),
    products: products.map((p) => [p.id, p.name, p.unit, p.sell, p.qty]),
    ...(customers.length ? { customers: customers.map((c) => [c.id, c.name, c.phone ?? '']) } : {}),
  }

  try {
    const response = await callWithModelFallback(
      ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
      (model) =>
        ai.models.generateContent({
          model,
          contents: JSON.stringify(compactPayload),
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: model === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matched: {
                  type: Type.BOOLEAN,
                  description: 'True if the phrase represents a valid sales command or answer with at least one identifiable product or preset rule.',
                },
                summaryArabic: {
                  type: Type.STRING,
                  description: 'Concise Arabic summary of the parsed sale.',
                },
                method: {
                  type: Type.STRING,
                  description: 'Payment method: cash, credit, or partial.',
                },
                methodExplicit: {
                  type: Type.BOOLEAN,
                  description: 'True only if the seller explicitly stated cash, credit, or partial payment (or answered yes/no to payment prompt).',
                },
                discount: {
                  type: Type.NUMBER,
                  description: 'Invoice discount amount (>= 0).',
                },
                paid: {
                  type: Type.NUMBER,
                  description: 'Amount paid immediately when method is partial.',
                },
                paidExplicit: {
                  type: Type.BOOLEAN,
                  description: 'True if partial payment amount was explicitly stated.',
                },
                customerId: {
                  type: Type.STRING,
                  description: 'Matching customer ID from store customers if found, otherwise empty string.',
                },
                customerName: {
                  type: Type.STRING,
                  description: 'Customer name mentioned by the user, or empty string.',
                },
                customerExplicit: {
                  type: Type.BOOLEAN,
                  description: 'True if customer name was explicitly stated.',
                },
                customerPhone: {
                  type: Type.STRING,
                  description: 'Customer phone mentioned by the user, or empty string.',
                },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      productId: { type: Type.STRING, description: 'Exact matching product ID from catalog, or empty string if unknown.' },
                      productName: { type: Type.STRING, description: 'Product name matched or mentioned.' },
                      qty: { type: Type.NUMBER, description: 'Positive quantity sold (default 1 if unspecified).' },
                      qtyExplicit: { type: Type.BOOLEAN, description: 'True ONLY if the user explicitly stated a quantity/number; false for phrases like "علبة مسك" without a number.' },
                      unitPrice: { type: Type.NUMBER, description: 'Resolved unit price per single item.' },
                      priceMode: { type: Type.STRING, description: 'unit, total, or catalog.' },
                      priceExplicit: { type: Type.BOOLEAN, description: 'True ONLY if the user explicitly stated a price; false if using catalog price by default.' },
                    },
                  },
                },
                warnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Arabic warnings if any product is missing or ambiguous.',
                },
              },
            },
          },
        }),
    )

    const jsonStr = (response.text ?? '{}').trim()
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>
    return { status: 200, data: parsed }
  } catch (err) {
    const mapped = mapGeminiError(err)
    return {
      status: mapped.status,
      data: {
        error: mapped.message,
        ...(mapped.retryAfterSeconds ? { retryAfterSeconds: mapped.retryAfterSeconds } : {}),
      },
    }
  }
}

export async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try { return JSON.parse(req.body) } catch { return {} }
    }
    return req.body
  }
  const chunks: Buffer[] = []
  let totalBytes = 0
  const maxBytes = 8 * 1024 * 1024
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buf.length
    if (totalBytes > maxBytes) {
      throw new Error('Request body too large')
    }
    chunks.push(buf)
  }
  if (chunks.length === 0) return {}
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try { return JSON.parse(raw) } catch { return {} }
}

export function sendJson(res: ServerResponse, status: number, data: Record<string, unknown>): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

export function sendText(res: ServerResponse, status: number, contentType: string, text: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', contentType)
  res.end(text)
}

export function resolveOriginFromHeaders(headers: IncomingHttpHeaders): string {
  const rawHost = headers['x-forwarded-host'] ?? headers.host ?? 'localhost:3000'
  const host = (Array.isArray(rawHost) ? rawHost[0] : rawHost).split(',')[0].trim()
  const rawProto = headers['x-forwarded-proto']
  const proto = rawProto
    ? (Array.isArray(rawProto) ? rawProto[0] : rawProto).split(',')[0].trim()
    : host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http'
      : 'https'
  return `${proto}://${host}`
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '')
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n')
}

export function buildSitemapXml(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '')
  const urls = [
    { loc: `${cleanOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${cleanOrigin}/register`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${cleanOrigin}/login`, changefreq: 'monthly', priority: '0.7' },
  ]
  const items = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    )
    .join('\n')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    items,
    '</urlset>',
    '',
  ].join('\n')
}
