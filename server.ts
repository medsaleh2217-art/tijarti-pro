import 'dotenv/config'
import fs from 'node:fs'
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
  app.use(express.json({ limit: '8mb' }))

  app.get('/robots.txt', (req, res) => {
    const origin = resolveOriginFromHeaders(req.headers)
    res.type('text/plain; charset=utf-8').send(buildRobotsTxt(origin))
  })

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveOriginFromHeaders(req.headers)
    res.type('application/xml; charset=utf-8').send(buildSitemapXml(origin))
  })

  app.post('/api/ai/transcribe', async (req, res) => {
    const result = await processTranscribeRequest(req.body)
    res.status(result.status).json(result.data)
  })

  app.post('/api/ai/parse-sale', async (req, res) => {
    const result = await processParseSaleRequest(req.body)
    res.status(result.status).json(result.data)
  })

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    })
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tijarti PRO server running on http://0.0.0.0:${PORT}`)
  })
}

startServer().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
