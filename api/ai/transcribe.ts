import type { IncomingMessage, ServerResponse } from 'node:http'
import { PayloadTooLargeError, processTranscribeRequest, readJsonBody, sendJson } from '../../server/aiHandlers.ts'

export default async function handler(
  req: IncomingMessage & { body?: unknown; method?: string },
  res: ServerResponse,
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' })
    return
  }
  try {
    const body = await readJsonBody(req)
    const result = await processTranscribeRequest(body, req.headers)
    sendJson(res, result.status, result.data)
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, 413, { error: err.message })
      return
    }
    sendJson(res, 400, { error: 'تعذر قراءة بيانات الطلب.' })
  }
}
