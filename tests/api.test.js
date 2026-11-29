import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHandler } from '../api/advise.js'
import { createRateLimiter } from '../api/_lib/rateLimit.js'
import { createApp } from '../server/app.js'

let server

async function start(options = {}) {
  const handler = createHandler({ env: {}, getLive: async () => null, ...options })
  server = createApp(handler).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  return `http://127.0.0.1:${server.address().port}/api/advise`
}

const post = (url, body, type = 'application/json') =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body })

afterEach(() => server?.close())

describe('POST /api/advise', () => {
  it('returns offline advice without a key', async () => {
    const res = await post(await start(), JSON.stringify({ question: 'walk?', pm25: 105 }))
    expect(res.status).toBe(200)
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
    expect(res.headers.get('x-powered-by')).toBeNull()
    expect(await res.json()).toMatchObject({ source: 'offline-rules' })
  })

  it('uses the AI provider when configured', async () => {
    const url = await start({
      env: { LLM_API_KEY: 'k' },
      fetchImpl: async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: 'AI says' } }] })),
    })
    const res = await post(url, JSON.stringify({ question: 'hi' }))
    expect(await res.json()).toMatchObject({ answer: 'AI says', source: 'ai' })
  })

  it('falls back without leaking provider errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const url = await start({
      env: { LLM_API_KEY: 'k' },
      getLive: async () => ({ pm25: 40 }),
      fetchImpl: async () => new Response('private detail', { status: 500 }),
    })
    const body = await (await post(url, JSON.stringify({ question: 'hi' }))).text()
    expect(body).toContain('live-rules')
    expect(body).not.toContain('private detail')
  })

  it.each([
    ['{}', 'application/json', 400],
    ['{bad', 'application/json', 400],
    ['question=hi', 'text/plain', 415],
    [JSON.stringify({ question: 'x'.repeat(20000) }), 'application/json', 413],
  ])('rejects invalid request %#', async (body, type, status) => {
    expect((await post(await start(), body, type)).status).toBe(status)
  })

  it('rate limits repeat callers', async () => {
    const url = await start({ isAllowed: createRateLimiter({ limit: 1 }) })
    const body = JSON.stringify({ question: 'hi' })
    await post(url, body)
    const res = await post(url, body)
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('60')
  })

  it('allows only GET and POST', async () => {
    const url = await start()
    expect((await fetch(url)).status).toBe(200)
    expect((await fetch(url, { method: 'DELETE' })).status).toBe(405)
  })
})

describe('handler with a string body', () => {
  it('parses JSON strings and rejects broken ones', async () => {
    const handler = createHandler({ env: {}, getLive: async () => null })
    const run = async (body) => {
      const res = { setHeader() {}, status: vi.fn().mockReturnThis(), json: vi.fn() }
      await handler({ method: 'POST', headers: { 'content-type': 'application/json' }, body }, res)
      return res.status.mock.calls[0][0]
    }
    expect(await run('{"question":"hi"}')).toBe(200)
    expect(await run('{nope')).toBe(400)
  })
})
