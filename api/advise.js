import { fallbackAdvice } from './_lib/fallback.js'
import { askAi } from './_lib/llm.js'
import { createRateLimiter } from './_lib/rateLimit.js'
import { parseRequest } from './_lib/validate.js'
import { createWeatherClient } from './_lib/weather.js'

const MAX_BODY_BYTES = 10_000

const clientIp = (req) =>
  req.headers['x-real-ip'] ||
  String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim() ||
  req.socket?.remoteAddress ||
  'unknown'

function readBody(req) {
  if (typeof req.body !== 'string') return req.body
  try {
    return JSON.parse(req.body)
  } catch {
    return null
  }
}

/** Builds the request handler; dependencies are injectable for testing. */
export function createHandler({
  env = process.env,
  fetchImpl = fetch,
  getLive = createWeatherClient({ fetchImpl }),
  isAllowed = createRateLimiter(),
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')

    if (req.method === 'GET') return res.status(200).json({ status: 'ok' })
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      return res.status(405).json({ error: 'Method not allowed' })
    }
    if (!String(req.headers['content-type']).startsWith('application/json')) {
      return res.status(415).json({ error: 'Content-Type must be application/json' })
    }
    if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
      return res.status(413).json({ error: 'Request is too large' })
    }
    if (!isAllowed(clientIp(req))) {
      res.setHeader('Retry-After', '60')
      return res.status(429).json({ error: 'Too many requests. Try again in a minute.' })
    }

    const { input, error } = parseRequest(readBody(req))
    if (error) return res.status(400).json({ error })

    const live = await getLive(input.cityKey)
    try {
      const answer = await askAi(env, input, live, fetchImpl)
      if (answer) return res.status(200).json({ answer, source: 'ai', live })
      console.warn('AI not configured: set GEMINI_API_KEY or LLM_API_KEY for this environment')
    } catch (err) {
      console.error('AI request failed:', err.message)
    }
    const source = live ? 'live-rules' : 'offline-rules'
    return res.status(200).json({ answer: fallbackAdvice(input, live), source, live })
  }
}

export default createHandler()
