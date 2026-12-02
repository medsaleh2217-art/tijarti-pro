import 'dotenv/config'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import express from 'express'
import {
  buildRobotsTxt,
  buildSitemapXml,
  processParseSaleRequest,
  processTranscribeRequest,
  resolveOriginFromHeaders,
} from './server/aiHandlers.ts'

const PORT = Number(process.env.PORT) || 3000
const IS_PROD = process.env.NODE_ENV === 'production'

async function startServer() {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=()')
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    }
    next()
  })
  app.use(express.json({ limit: '4mb' }))
  app.use((err: { type?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'حجم الطلب أو التسجيل الصوتي كبير جداً (الحد الأقصى 4MB).' })
      return
    }
    next(err)
  })

  app.get('/robots.txt', (req, res) => {
    const origin = resolveOriginFromHeaders(req.headers)
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(origin))
  })

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveOriginFromHeaders(req.headers)
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600')
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(origin))
  })

  app.post('/api/ai/transcribe', async (req, res) => {
    const result = await processTranscribeRequest(req.body, req.headers)
    res.status(result.status).json(result.data)
  })

  app.post('/api/ai/parse-sale', async (req, res) => {
    const result = await processParseSaleRequest(req.body, req.headers)
    res.status(result.status).json(result.data)
  })

  const httpServer = http.createServer(app)
  const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE)

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    })
    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client')
          if (!transformed) return next()
          const code = transformed.code.replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\([\s\S]*?\}\);/,
            'const wsTransport = { connect: async () => {}, disconnect: async () => {}, send: () => {} };',
          )
          res.type('application/javascript').send(code)
        } catch (err) {
          next(err)
        }
      })
    }
    app.use(vite.middlewares)
  } else {
    const distDir = path.resolve(process.cwd(), 'dist')
    app.use(express.static(distDir))
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html')
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile)
      } else {
        res.status(404).send('Build output not found')
      }
    })
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Tijarti PRO server running on http://0.0.0.0:${PORT}`)
  })
}

startServer().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
