import type { IncomingMessage, ServerResponse } from 'node:http'
import { buildSitemapXml, resolveOriginFromHeaders, sendText } from '../server/aiHandlers.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const origin = resolveOriginFromHeaders(req.headers)
  sendText(res, 200, 'application/xml; charset=utf-8', buildSitemapXml(origin))
}
