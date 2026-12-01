import type { IncomingMessage, ServerResponse } from 'node:http'
import { buildRobotsTxt, resolveOriginFromHeaders, sendText } from '../server/aiHandlers.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const origin = resolveOriginFromHeaders(req.headers)
  sendText(res, 200, 'text/plain; charset=utf-8', buildRobotsTxt(origin))
}
