import crypto from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import {
  MAX_AI_REQUEST_BYTES,
  MAX_AUDIO_BASE64_CHARS,
  PayloadTooLargeError,
  buildRobotsTxt,
  buildSitemapXml,
  evaluateAiEntitlementDocs,
  mapGeminiError,
  processParseSaleRequest,
  processTranscribeRequest,
  readJsonBody,
  resetAiRateLimitsForTests,
  resolveOriginFromHeaders,
  setAiEntitlementVerifierForTests,
  setFirebaseTokenVerifierForTests,
  verifyFirebaseJwtWithCerts,
} from '../../server/aiHandlers.ts'

function makeSignedJwt(
  privateKey: crypto.KeyObject,
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
): string {
  const b64u = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj), 'utf8')
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
  const headerPart = b64u(header)
  const payloadPart = b64u(payload)
  const signer = crypto.createSign('RSA-SHA256')
  signer.update(`${headerPart}.${payloadPart}`)
  signer.end()
  const sig = signer
    .sign(privateKey)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
  return `${headerPart}.${payloadPart}.${sig}`
}

afterEach(() => {
  setFirebaseTokenVerifierForTests(null)
  setAiEntitlementVerifierForTests(null)
  resetAiRateLimitsForTests()
})

describe('تهيئة النشر على Vercel وفهرسة Google SEO', () => {
  it('يستخرج النطاق والبروتوكول الصحيحين من ترويسات Vercel ويرفض الترويسات الخبيثة', () => {
    expect(
      resolveOriginFromHeaders({
        'x-forwarded-host': 'tijarti-pro.vercel.app',
        'x-forwarded-proto': 'https',
      }),
    ).toBe('https://tijarti-pro.vercel.app')

    expect(resolveOriginFromHeaders({ host: 'localhost:3000' })).toBe('http://localhost:3000')

    expect(
      resolveOriginFromHeaders({
        'x-forwarded-host': 'evil.example/path\r\nInjected: 1',
        'x-forwarded-proto': 'javascript',
      }),
    ).toBe('http://localhost:3000')
  })

  it('ينشئ ملف robots.txt و sitemap.xml مطابقين للنطاق الحالي ويهرب أحرف XML', () => {
    const robots = buildRobotsTxt('https://tijarti-pro.vercel.app/')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Disallow: /admin')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toContain('Sitemap: https://tijarti-pro.vercel.app/sitemap.xml')

    const sitemap = buildSitemapXml('https://tijarti-pro.vercel.app')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/</loc>')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/register</loc>')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/login</loc>')

    const escaped = buildSitemapXml('https://example.com/?a=1&b="x"<y>')
    expect(escaped).not.toContain('"<y>')
    expect(escaped).toContain('&amp;')
    expect(escaped).toContain('&lt;')

    const prodRobots = buildRobotsTxt('https://tijartipro.vercel.app')
    expect(prodRobots).toContain('Sitemap: https://tijartipro.vercel.app/sitemap.xml')
    const prodSitemap = buildSitemapXml('https://tijartipro.vercel.app', '2026-12-02')
    expect(prodSitemap).toContain('<loc>https://tijartipro.vercel.app/</loc>')
    expect(prodSitemap).toContain('<lastmod>2026-12-02</lastmod>')
  })

  it('يتضمن index.html وسوم SEO وOpen Graph وTwitter وSchema.org SoftwareApplication لموريتانيا', async () => {
    const fs = await import('node:fs')
    const path = await import('node:path')
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')

    expect(html).toContain('<title>تجارتي برو | إدارة المحلات والمبيعات والمخزون في موريتانيا</title>')
    expect(html).toContain('rel="canonical" href="https://tijartipro.vercel.app/"')
    expect(html).toContain('name="geo.region" content="MR"')
    expect(html).toContain('property="og:url" content="https://tijartipro.vercel.app/"')
    expect(html).toContain('property="og:image" content="https://tijartipro.vercel.app/pwa-512x512.png"')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
    expect(html).toContain('name="twitter:image" content="https://tijartipro.vercel.app/pwa-512x512.png"')
    expect(html).toContain('"@type": "SoftwareApplication"')
    expect(html).toContain('"priceCurrency": "MRU"')
    expect(html).toContain('"Mauritania"')
  })
})

describe('أمان واجهات الذكاء الاصطناعي /api/ai/*', () => {
  it('يرفض الطلبات غير المصرح لها (بدون Bearer token) برمز 401', async () => {
    const res1 = await processTranscribeRequest({ audioBase64: 'AAA' })
    expect(res1.status).toBe(401)

    const res2 = await processParseSaleRequest({ transcript: 'بيع شاي' })
    expect(res2.status).toBe(401)
  })

  it('يتحقق من توقيع Firebase JWT ومطالبه (aud/iss/exp) ويرفض التوكن المزور أو المنتهي', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    const certs = { kid1: pubPem }
    const now = 1_700_000_000
    const projectId = 'tijarti-test'

    const valid = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'kid1' },
      {
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: 'user_123',
        email: 'owner@example.com',
        iat: now - 10,
        auth_time: now - 10,
        exp: now + 3600,
      },
    )
    expect(verifyFirebaseJwtWithCerts(valid, projectId, certs, now)).toEqual({
      uid: 'user_123',
      email: 'owner@example.com',
    })

    const expired = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'kid1' },
      {
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: 'user_123',
        iat: now - 4000,
        exp: now - 5,
      },
    )
    expect(verifyFirebaseJwtWithCerts(expired, projectId, certs, now)).toBeNull()

    const wrongAud = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'kid1' },
      {
        aud: 'other-project',
        iss: `https://securetoken.google.com/${projectId}`,
        sub: 'user_123',
        iat: now - 10,
        exp: now + 3600,
      },
    )
    expect(verifyFirebaseJwtWithCerts(wrongAud, projectId, certs, now)).toBeNull()
  })

  it('يتحقق من صحة الإدخال والحد الأقصى لحجم الصوت (413) وحد الطلبات (429)', async () => {
    setFirebaseTokenVerifierForTests(async (tok) => (tok === 'ok-token' ? { uid: 'u-limit-1' } : null))
    setAiEntitlementVerifierForTests(async () => ({
      ok: true,
      context: { storeId: 'store-1', planId: 'pro', role: 'owner' },
    }))
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'test-dummy-key'
    try {
      const headers = { authorization: 'Bearer ok-token' }

      const transcribeRes = await processTranscribeRequest({ audioBase64: '' }, headers)
      expect(transcribeRes.status).toBe(400)

      const parseRes = await processParseSaleRequest({ transcript: '   ' }, headers)
      expect(parseRes.status).toBe(400)

      const hugeAudio = 'A'.repeat(MAX_AUDIO_BASE64_CHARS + 1)
      const tooBigRes = await processTranscribeRequest({ audioBase64: hugeAudio }, headers)
      expect(tooBigRes.status).toBe(413)

      // تم استهلاك 3 طلبات أعلاه؛ نستهلك الـ 17 المتبقية ثم نختبر الطلب رقم 21
      for (let i = 0; i < 17; i++) {
        const r = await processParseSaleRequest({ transcript: '' }, headers)
        expect(r.status).toBe(400)
      }
      const limited = await processParseSaleRequest({ transcript: 'شاي' }, headers)
      expect(limited.status).toBe(429)
      expect(limited.data.retryAfterSeconds).toBeTypeOf('number')
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = prevKey
    }
  })

  it('يرفض الباقة المجانية والمنتهية والدور غير المخول وتمرير متجر آخر برمز 403', () => {
    const base = {
      userDoc: { storeId: 'store-a', disabled: false },
      storeDoc: { status: 'active', planId: 'pro', planExpiresAt: 2_000_000_000_000 },
      memberDoc: { active: true, role: 'sales' },
      nowMs: 1_700_000_000_000,
    }
    expect(evaluateAiEntitlementDocs(base).ok).toBe(true)

    const freeStore = evaluateAiEntitlementDocs({
      ...base,
      storeDoc: { status: 'active', planId: 'free' },
    })
    expect(freeStore.ok).toBe(false)
    if (!freeStore.ok) expect(freeStore.result.status).toBe(403)

    const expiredStore = evaluateAiEntitlementDocs({
      ...base,
      storeDoc: { status: 'active', planId: 'pro', planExpiresAt: 1_600_000_000_000 },
    })
    expect(expiredStore.ok).toBe(false)
    if (!expiredStore.ok) expect(expiredStore.result.status).toBe(403)

    const accountant = evaluateAiEntitlementDocs({
      ...base,
      memberDoc: { active: true, role: 'accountant' },
    })
    expect(accountant.ok).toBe(false)
    if (!accountant.ok) expect(accountant.result.status).toBe(403)

    const crossStore = evaluateAiEntitlementDocs({
      ...base,
      requestedStoreId: 'store-b',
    })
    expect(crossStore.ok).toBe(false)
    if (!crossStore.ok) expect(crossStore.result.status).toBe(403)

    const disabledUser = evaluateAiEntitlementDocs({
      ...base,
      userDoc: { storeId: 'store-a', disabled: true },
    })
    expect(disabledUser.ok).toBe(false)
    if (!disabledUser.ok) expect(disabledUser.result.status).toBe(403)
  })

  it('يرفض جسم الطلب الأكبر من 4MB برمز 413 ولا يُسرّب الخطأ الخام في الحالة 500', async () => {
    const oversized = { audioBase64: 'x'.repeat(MAX_AI_REQUEST_BYTES + 1024) }
    await expect(readJsonBody({ body: oversized } as never)).rejects.toBeInstanceOf(PayloadTooLargeError)

    const mapped = mapGeminiError(new Error('INTERNAL_SECRET_TRACE: key=AIzaFake123 failed at host 10.0.0.1'))
    expect(mapped.status).toBe(500)
    expect(mapped.message).not.toContain('INTERNAL_SECRET_TRACE')
    expect(mapped.message).not.toContain('AIzaFake123')
    expect('raw' in mapped).toBe(false)
  })
})
