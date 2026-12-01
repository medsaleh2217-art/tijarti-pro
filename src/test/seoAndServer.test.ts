import { describe, expect, it } from 'vitest'
import {
  buildRobotsTxt,
  buildSitemapXml,
  processParseSaleRequest,
  processTranscribeRequest,
  resolveOriginFromHeaders,
} from '../../server/aiHandlers.ts'

describe('تهيئة النشر على Vercel وفهرسة Google SEO', () => {
  it('يستخرج النطاق والبروتوكول الصحيحين من ترويسات Vercel', () => {
    expect(
      resolveOriginFromHeaders({
        'x-forwarded-host': 'tijarti-pro.vercel.app',
        'x-forwarded-proto': 'https',
      }),
    ).toBe('https://tijarti-pro.vercel.app')

    expect(resolveOriginFromHeaders({ host: 'localhost:3000' })).toBe('http://localhost:3000')
  })

  it('ينشئ ملف robots.txt و sitemap.xml مطابقين للنطاق الحالي', () => {
    const robots = buildRobotsTxt('https://tijarti-pro.vercel.app/')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Disallow: /admin')
    expect(robots).toContain('Disallow: /api/')
    expect(robots).toContain('Sitemap: https://tijarti-pro.vercel.app/sitemap.xml')

    const sitemap = buildSitemapXml('https://tijarti-pro.vercel.app')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/</loc>')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/register</loc>')
    expect(sitemap).toContain('<loc>https://tijarti-pro.vercel.app/login</loc>')
  })

  it('يتحقق من أخطاء الإدخال في دوال الذكاء الاصطناعي بشكل آمن', async () => {
    const prevKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'test-dummy-key'
    try {
      const transcribeRes = await processTranscribeRequest({ audioBase64: '' })
      expect(transcribeRes.status).toBe(400)

      const parseRes = await processParseSaleRequest({ transcript: '   ' })
      expect(parseRes.status).toBe(400)
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = prevKey
    }
  })
})
