import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http'
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai'

export interface AiRouteResult {
  status: number
  data: Record<string, unknown>
}

export class PayloadTooLargeError extends Error {
  status = 413
  constructor(message = 'حجم الطلب أو التسجيل الصوتي كبير جداً (الحد الأقصى 4MB).') {
    super(message)
    this.name = 'PayloadTooLargeError'
  }
}

export const MAX_AI_REQUEST_BYTES = 4 * 1024 * 1024
export const MAX_AUDIO_BASE64_CHARS = 4_000_000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20
const GOOGLE_X509_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'

interface CertCacheEntry {
  certs: Record<string, string>
  fetchedAtMs: number
  expiresAtMs: number
}

let certCache: CertCacheEntry | null = null
const userRateBuckets = new Map<string, number[]>()

export interface VerifiedFirebaseUser {
  uid: string
  email?: string
}

export interface AiEntitlementContext {
  storeId: string
  planId: string
  role: string
}

type TokenVerifierFn = (token: string) => Promise<VerifiedFirebaseUser | null>
type EntitlementVerifierFn = (
  user: VerifiedFirebaseUser,
  token: string,
  requestedStoreId?: string,
) => Promise<{ ok: true; context: AiEntitlementContext } | { ok: false; result: AiRouteResult }>

let customTokenVerifierForTests: TokenVerifierFn | null = null
let customEntitlementVerifierForTests: EntitlementVerifierFn | null = null

export function setFirebaseTokenVerifierForTests(fn: TokenVerifierFn | null): void {
  customTokenVerifierForTests = fn
}

export function setAiEntitlementVerifierForTests(fn: EntitlementVerifierFn | null): void {
  customEntitlementVerifierForTests = fn
}

export function resetAiRateLimitsForTests(): void {
  userRateBuckets.clear()
}

let cachedAppletConfig: { projectId?: string; firestoreDatabaseId?: string } | null | undefined

function readAppletConfig(): { projectId?: string; firestoreDatabaseId?: string } | null {
  if (cachedAppletConfig !== undefined) return cachedAppletConfig
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json')
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: unknown
        firestoreDatabaseId?: unknown
      }
      cachedAppletConfig = {
        projectId: typeof parsed.projectId === 'string' ? parsed.projectId.trim() : undefined,
        firestoreDatabaseId:
          typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId.trim() : undefined,
      }
      return cachedAppletConfig
    }
  } catch {
    /* ignore config read errors */
  }
  cachedAppletConfig = null
  return null
}

function resolveFirebaseProjectId(): string {
  const fromEnv = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    ''
  ).trim()
  if (fromEnv) return fromEnv
  return readAppletConfig()?.projectId || 'enduring-skein-b5xj8'
}

function resolveFirestoreDatabaseId(): string {
  const fromEnv = (
    process.env.FIREBASE_DATABASE_ID ||
    process.env.VITE_FIREBASE_DATABASE_ID ||
    ''
  ).trim()
  if (fromEnv) return fromEnv

  const envProj = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    ''
  ).trim()
  const cfg = readAppletConfig()
  if ((!envProj || envProj === cfg?.projectId) && cfg?.firestoreDatabaseId) {
    return cfg.firestoreDatabaseId
  }
  return '(default)'
}

type FirestoreRestValue = {
  stringValue?: string
  integerValue?: string
  doubleValue?: number
  booleanValue?: boolean
  nullValue?: null
}

function decodeFirestoreField(v: FirestoreRestValue | undefined): unknown {
  if (!v || typeof v !== 'object') return undefined
  if ('stringValue' in v) return v.stringValue
  if ('booleanValue' in v) return Boolean(v.booleanValue)
  if ('integerValue' in v && v.integerValue !== undefined) return Number(v.integerValue)
  if ('doubleValue' in v && typeof v.doubleValue === 'number') return v.doubleValue
  if ('nullValue' in v) return null
  return undefined
}

function decodeFirestoreDocFields(docJson: { fields?: Record<string, FirestoreRestValue> } | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const fields = docJson?.fields
  if (!fields || typeof fields !== 'object') return out
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreField(v)
  }
  return out
}

export function evaluateAiEntitlementDocs(params: {
  userDoc: Record<string, unknown> | null
  storeDoc: Record<string, unknown> | null
  memberDoc: Record<string, unknown> | null
  requestedStoreId?: string
  nowMs?: number
}): { ok: true; context: AiEntitlementContext } | { ok: false; result: AiRouteResult } {
  const nowMs = params.nowMs ?? Date.now()
  if (!params.userDoc) {
    return {
      ok: false,
      result: { status: 403, data: { error: 'لم يتم العثور على ملف المستخدم أو المتجر.' } },
    }
  }
  if (params.userDoc.disabled === true) {
    return {
      ok: false,
      result: { status: 403, data: { error: 'تم تعطيل هذا الحساب. تواصل مع الدعم.' } },
    }
  }

  const storeId = typeof params.userDoc.storeId === 'string' ? params.userDoc.storeId.trim() : ''
  if (!storeId || !/^[a-zA-Z0-9_-]{1,128}$/.test(storeId)) {
    return {
      ok: false,
      result: { status: 403, data: { error: 'لا يرتبط هذا الحساب بمتجر صالح.' } },
    }
  }
  if (params.requestedStoreId && params.requestedStoreId !== storeId) {
    return {
      ok: false,
      result: { status: 403, data: { error: 'غير مصرح بالوصول إلى بيانات هذا المتجر.' } },
    }
  }

  if (!params.storeDoc || params.storeDoc.status !== 'active') {
    return {
      ok: false,
      result: { status: 403, data: { error: 'المتجر غير موجود أو معطّل حالياً.' } },
    }
  }

  const planId = typeof params.storeDoc.planId === 'string' ? params.storeDoc.planId : 'free'
  const expiresAt =
    typeof params.storeDoc.planExpiresAt === 'number' && Number.isFinite(params.storeDoc.planExpiresAt)
      ? params.storeDoc.planExpiresAt
      : typeof params.storeDoc.planExpires === 'number' && Number.isFinite(params.storeDoc.planExpires)
        ? params.storeDoc.planExpires
        : null
  const isPaid = (planId === 'pro' || planId === 'business') && (expiresAt === null || expiresAt > nowMs)
  if (!isPaid) {
    return {
      ok: false,
      result: {
        status: 403,
        data: { error: 'المساعد الذكي للمبيعات متاح في الباقة الاحترافية وباقة الأعمال فقط.' },
      },
    }
  }

  if (!params.memberDoc || params.memberDoc.active !== true) {
    return {
      ok: false,
      result: { status: 403, data: { error: 'تم تعطيل عضويتك في هذا المتجر.' } },
    }
  }

  const role = typeof params.memberDoc.role === 'string' ? params.memberDoc.role : ''
  if (role !== 'owner' && role !== 'manager' && role !== 'sales') {
    return {
      ok: false,
      result: { status: 403, data: { error: 'صلاحيتك الحالية لا تسمح باستخدام المساعد الذكي للمبيعات.' } },
    }
  }

  return { ok: true, context: { storeId, planId, role } }
}

async function fetchFirestoreDocWithToken(
  projectId: string,
  dbId: string,
  docPath: string,
  token: string,
): Promise<{ status: number; fields: Record<string, unknown> | null }> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/${docPath}`
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  })
  if (res.status === 404 || res.status === 403) {
    return { status: res.status, fields: null }
  }
  if (!res.ok) {
    throw new Error(`Firestore REST error: HTTP ${res.status}`)
  }
  const parsed = (await res.json()) as { fields?: Record<string, FirestoreRestValue> }
  return { status: res.status, fields: decodeFirestoreDocFields(parsed) }
}

async function verifyUserAiEntitlement(
  user: VerifiedFirebaseUser,
  token: string,
  requestedStoreId?: string,
): Promise<{ ok: true; context: AiEntitlementContext } | { ok: false; result: AiRouteResult }> {
  if (customEntitlementVerifierForTests) {
    return customEntitlementVerifierForTests(user, token, requestedStoreId)
  }

  const projectId = resolveFirebaseProjectId()
  const dbId = resolveFirestoreDatabaseId()
  try {
    const userRes = await fetchFirestoreDocWithToken(
      projectId,
      dbId,
      `users/${encodeURIComponent(user.uid)}`,
      token,
    )
    const userDoc = userRes.fields
    const storeId = typeof userDoc?.storeId === 'string' ? userDoc.storeId.trim() : ''
    if (!userDoc || !storeId || !/^[a-zA-Z0-9_-]{1,128}$/.test(storeId)) {
      return evaluateAiEntitlementDocs({ userDoc, storeDoc: null, memberDoc: null, requestedStoreId })
    }

    const [storeRes, memberRes] = await Promise.all([
      fetchFirestoreDocWithToken(projectId, dbId, `stores/${encodeURIComponent(storeId)}`, token),
      fetchFirestoreDocWithToken(
        projectId,
        dbId,
        `stores/${encodeURIComponent(storeId)}/members/${encodeURIComponent(user.uid)}`,
        token,
      ),
    ])

    return evaluateAiEntitlementDocs({
      userDoc,
      storeDoc: storeRes.fields,
      memberDoc: memberRes.fields,
      requestedStoreId,
    })
  } catch (err) {
    console.error('[AI Entitlement Verification Error]', err)
    return {
      ok: false,
      result: {
        status: 503,
        data: { error: 'تعذر التحقق من صلاحية المتجر والاشتراك حالياً. يرجى المحاولة بعد لحظات.' },
      },
    }
  }
}

function decodeBase64Url(segment: string): Buffer | null {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) return null
  const padLen = (4 - (segment.length % 4)) % 4
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen)
  return Buffer.from(normalized, 'base64')
}

export function verifyFirebaseJwtWithCerts(
  token: string,
  projectId: string,
  certs: Record<string, string>,
  nowSec = Math.floor(Date.now() / 1000),
): VerifiedFirebaseUser | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [headerB64, payloadB64, sigB64] = parts

  const headerBuf = decodeBase64Url(headerB64)
  const payloadBuf = decodeBase64Url(payloadB64)
  const sigBuf = decodeBase64Url(sigB64)
  if (!headerBuf || !payloadBuf || !sigBuf) return null

  let header: { alg?: unknown; kid?: unknown }
  let payload: {
    aud?: unknown
    iss?: unknown
    sub?: unknown
    exp?: unknown
    iat?: unknown
    auth_time?: unknown
    email?: unknown
  }
  try {
    header = JSON.parse(headerBuf.toString('utf8'))
    payload = JSON.parse(payloadBuf.toString('utf8'))
  } catch {
    return null
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null
  const certPem = certs[header.kid]
  if (!certPem) return null

  try {
    const verifier = crypto.createVerify('RSA-SHA256')
    verifier.update(`${headerB64}.${payloadB64}`)
    verifier.end()
    if (!verifier.verify(certPem, sigBuf)) return null
  } catch {
    return null
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`
  if (payload.aud !== projectId || payload.iss !== expectedIssuer) return null
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) return null
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) return null
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || !Number.isFinite(payload.auth_time) || payload.auth_time > nowSec + 300)
  ) {
    return null
  }

  return {
    uid: payload.sub,
    ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
  }
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now()
  if (!forceRefresh && certCache && now < certCache.expiresAtMs) {
    return certCache.certs
  }
  const res = await fetch(GOOGLE_X509_CERTS_URL, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys: HTTP ${res.status}`)
  }
  const certs = (await res.json()) as Record<string, string>
  const cc = res.headers.get('cache-control') || ''
  const maxAgeMatch = cc.match(/max-age=(\d+)/i)
  const maxAgeMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3_600_000
  certCache = {
    certs,
    fetchedAtMs: now,
    expiresAtMs: now + maxAgeMs,
  }
  return certs
}

export function extractBearerToken(headers?: IncomingHttpHeaders): string | null {
  if (!headers) return null
  const raw = headers.authorization ?? (headers as Record<string, unknown>).Authorization
  const val = Array.isArray(raw) ? raw[0] : typeof raw === 'string' ? raw : ''
  const match = val.match(/^Bearer\s+(\S+)$/i)
  return match?.[1]?.trim() || null
}

export async function verifyFirebaseAuthHeader(headers?: IncomingHttpHeaders): Promise<VerifiedFirebaseUser | null> {
  const token = extractBearerToken(headers)
  if (!token) return null

  if (customTokenVerifierForTests) {
    return customTokenVerifierForTests(token)
  }

  const parts = token.split('.')
  if (parts.length !== 3) return null
  const headerBuf = decodeBase64Url(parts[0])
  if (!headerBuf) return null
  let kid = ''
  try {
    const parsedHeader = JSON.parse(headerBuf.toString('utf8')) as { kid?: unknown }
    if (typeof parsedHeader.kid === 'string') kid = parsedHeader.kid
  } catch {
    return null
  }
  if (!kid) return null

  const projectId = resolveFirebaseProjectId()
  let certs = await fetchGooglePublicCerts(false)
  if (!certs[kid] && (!certCache || Date.now() - certCache.fetchedAtMs > 60_000)) {
    certs = await fetchGooglePublicCerts(true)
  }
  return verifyFirebaseJwtWithCerts(token, projectId, certs)
}

export function checkUserRateLimit(
  uid: string,
  nowMs = Date.now(),
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS
  const existing = userRateBuckets.get(uid) ?? []
  const recent = existing.filter((ts) => ts > cutoff)

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0] ?? nowMs
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000))
    userRateBuckets.set(uid, recent)
    return { allowed: false, retryAfterSeconds }
  }

  recent.push(nowMs)
  userRateBuckets.set(uid, recent)
  // تنظيف دوري لمنع تضخم الخريطة في الذاكرة
  if (userRateBuckets.size > 1000) {
    for (const [k, list] of userRateBuckets.entries()) {
      if (!list.some((ts) => ts > cutoff)) userRateBuckets.delete(k)
    }
  }
  return { allowed: true }
}

async function authorizeAndThrottleAiRequest(
  headers?: IncomingHttpHeaders,
  requestedStoreId?: string,
): Promise<{ ok: true; user: VerifiedFirebaseUser } | { ok: false; result: AiRouteResult }> {
  const token = extractBearerToken(headers)
  let user: VerifiedFirebaseUser | null = null
  try {
    user = await verifyFirebaseAuthHeader(headers)
  } catch (err) {
    console.error('[AI Auth Verification Error]', err)
    return {
      ok: false,
      result: {
        status: 401,
        data: { error: 'تعذر التحقق من جلسة المستخدم. يرجى إعادة تسجيل الدخول.' },
      },
    }
  }

  if (!user || !token) {
    return {
      ok: false,
      result: {
        status: 401,
        data: { error: 'غير مصرح: يجب تسجيل الدخول أولاً لاستخدام المساعد الذكي.' },
      },
    }
  }

  const entitlement = await verifyUserAiEntitlement(user, token, requestedStoreId)
  if (!entitlement.ok) {
    return entitlement
  }

  const rate = checkUserRateLimit(user.uid)
  if (!rate.allowed) {
    return {
      ok: false,
      result: {
        status: 429,
        data: {
          error: `تجاوزت الحد المسموح للطلبات (${RATE_LIMIT_MAX_REQUESTS} طلباً في الدقيقة). انتظر ${rate.retryAfterSeconds} ثانية ثم أعد المحاولة.`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
      },
    }
  }

  return { ok: true, user }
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

export function mapGeminiError(err: unknown): { status: number; message: string; retryAfterSeconds?: number } {
  const raw = err instanceof Error ? err.message : String(err || '')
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
    message: 'تعذر معالجة الطلب بواسطة الذكاء الاصطناعي حالياً. يرجى المحاولة لاحقاً.',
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

export async function processTranscribeRequest(
  rawBody: unknown,
  headers?: IncomingHttpHeaders,
): Promise<AiRouteResult> {
  const body = (rawBody ?? {}) as {
    storeId?: unknown
    audioBase64?: unknown
    mimeType?: unknown
    productNames?: unknown
    pendingStep?: unknown
  }
  const requestedStoreId = typeof body.storeId === 'string' ? body.storeId.trim() : undefined
  const authResult = await authorizeAndThrottleAiRequest(headers, requestedStoreId)
  if (!authResult.ok) return authResult.result

  const ai = getGeminiClient()
  if (!ai) {
    return {
      status: 503,
      data: {
        error: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم. يرجى ضبطه في متغيرات البيئة (Environment Variables).',
      },
    }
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

  if (!audioBase64) {
    return { status: 400, data: { error: 'بيانات الصوت غير صالحة.' } }
  }
  if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
    return { status: 413, data: { error: 'حجم التسجيل الصوتي كبير جداً (الحد الأقصى 4MB). سجّل جملة أقصر.' } }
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
    console.error('[ai/transcribe error]', err)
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

export async function processParseSaleRequest(
  rawBody: unknown,
  headers?: IncomingHttpHeaders,
): Promise<AiRouteResult> {
  const body = (rawBody ?? {}) as {
    storeId?: unknown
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
  const requestedStoreId = typeof body.storeId === 'string' ? body.storeId.trim() : undefined
  const authResult = await authorizeAndThrottleAiRequest(headers, requestedStoreId)
  if (!authResult.ok) return authResult.result

  const ai = getGeminiClient()
  if (!ai) {
    return {
      status: 503,
      data: {
        error: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم. يرجى ضبطه في متغيرات البيئة (Environment Variables).',
      },
    }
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
    ...(customers.length ? { customers: customers.map((c) => [c.id, c.name]) } : {}),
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
    console.error('[ai/parse-sale error]', err)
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
      if (Buffer.byteLength(req.body, 'utf8') > MAX_AI_REQUEST_BYTES) {
        throw new PayloadTooLargeError()
      }
      try { return JSON.parse(req.body) } catch { return {} }
    }
    if (req.body && typeof req.body === 'object') {
      const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8')
      if (approxBytes > MAX_AI_REQUEST_BYTES) {
        throw new PayloadTooLargeError()
      }
    }
    return req.body
  }
  const chunks: Buffer[] = []
  let totalBytes = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    totalBytes += buf.length
    if (totalBytes > MAX_AI_REQUEST_BYTES) {
      throw new PayloadTooLargeError()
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
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(data))
}

export function sendText(res: ServerResponse, status: number, contentType: string, text: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', contentType)
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(text)
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const VALID_HOST_HEADER_RE = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/

export function resolveOriginFromHeaders(headers: IncomingHttpHeaders): string {
  const rawHost = headers['x-forwarded-host'] ?? headers.host ?? ''
  const candidateHost = (Array.isArray(rawHost) ? rawHost[0] : rawHost).split(',')[0].trim()
  const fallbackHost = (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'localhost:3000').trim()
  const host =
    candidateHost && candidateHost.length <= 253 && VALID_HOST_HEADER_RE.test(candidateHost) && !candidateHost.includes('..')
      ? candidateHost
      : VALID_HOST_HEADER_RE.test(fallbackHost)
        ? fallbackHost
        : 'localhost:3000'

  const rawProto = headers['x-forwarded-proto']
  const candidateProto = rawProto ? (Array.isArray(rawProto) ? rawProto[0] : rawProto).split(',')[0].trim().toLowerCase() : ''
  const proto =
    candidateProto === 'http' || candidateProto === 'https'
      ? candidateProto
      : host.startsWith('localhost') || host.startsWith('127.0.0.1')
        ? 'http'
        : 'https'
  return `${proto}://${host}`
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/[\r\n\x00-\x1f\x7f]/g, '').replace(/\/+$/, '')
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

export function buildSitemapXml(origin: string, lastmod = new Date().toISOString().slice(0, 10)): string {
  const cleanOrigin = origin.replace(/[\r\n\x00-\x1f\x7f]/g, '').replace(/\/+$/, '')
  const cleanLastmod = escapeXml(lastmod)
  const urls = [
    { loc: `${cleanOrigin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${cleanOrigin}/register`, changefreq: 'monthly', priority: '0.8' },
    { loc: `${cleanOrigin}/login`, changefreq: 'monthly', priority: '0.7' },
  ]
  const items = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${cleanLastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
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
