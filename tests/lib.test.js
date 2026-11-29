import { describe, expect, it, vi } from 'vitest'
import { fallbackAdvice } from '../api/_lib/fallback.js'
import { askAi } from '../api/_lib/llm.js'
import { createRateLimiter } from '../api/_lib/rateLimit.js'
import { parseRequest } from '../api/_lib/validate.js'
import { createWeatherClient, describeDispersion } from '../api/_lib/weather.js'

const input = parseRequest({ question: 'safe walk?', pm25: 105 }).input
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status })

describe('parseRequest', () => {
  it.each([
    [null, 'JSON object body is required'],
    [[], 'JSON object body is required'],
    [{}, 'question is required'],
    [{ question: 'x'.repeat(501) }, 'question is too long'],
    [{ question: 'hi', city: 'Atlantis' }, 'unsupported city'],
    [{ question: 'hi', city: '__proto__' }, 'unsupported city'],
  ])('rejects %j', (body, error) => {
    expect(parseRequest(body)).toEqual({ error })
  })

  it('clamps numbers and drops unknown profile values', () => {
    const { input: parsed } = parseRequest({
      question: ' hi ',
      city: 'Delhi NCR',
      pm25: 99999,
      profile: { household: -3, groups: ['asthma', '<script>'], commute: 'rocket', km: 9e9, x: 1 },
    })
    expect(parsed).toMatchObject({ question: 'hi', city: 'Delhi NCR', pm25: 1000 })
    expect(parsed.profile).toEqual({ household: 1, groups: ['asthma'], commute: 'petrol', km: 500 })
  })
})

describe('fallbackAdvice', () => {
  it.each([
    ['safe walk window', /outdoor exercise/],
    ['DIY purifier', /MERV-13/],
    ['hidden fumes', /exhaust/],
    ['commute impact', /metro or bus/],
    ['hello', /windows closed/],
  ])('answers "%s"', (question, expected) => {
    expect(fallbackAdvice({ ...input, question }, null)).toMatch(expected)
  })

  it('adds asthma guidance and omits missing live readings', () => {
    const text = fallbackAdvice(
      { ...input, profile: { ...input.profile, groups: ['asthma'] } },
      { temp: 20, pm25: null, humidity: null, windSpeed: null, condition: null, stagnation: null },
    )
    expect(text).toContain('reliever')
    expect(text).toContain('Your selected PM2.5 105')
    expect(text).not.toMatch(/null|undefined/)
  })
})

describe('askAi', () => {
  it('returns null without a key', async () => {
    const fetchImpl = vi.fn()
    expect(await askAi({}, input, null, fetchImpl)).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('sends the Gemini key in a header with the system prompt', async () => {
    const fetchImpl = vi.fn(async () =>
      reply({ candidates: [{ content: { parts: [{ text: ' ok ' }] } }] }),
    )
    expect(await askAi({ GEMINI_API_KEY: 'secret' }, input, null, fetchImpl)).toBe('ok')
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).not.toContain('secret')
    expect(options.headers['x-goog-api-key']).toBe('secret')
    expect(JSON.parse(options.body).systemInstruction.parts[0].text).toContain('VayuMitra')
  })

  it('tries the second Gemini model when the first fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(reply({}, 503))
      .mockResolvedValueOnce(reply({ candidates: [{ content: { parts: [{ text: 'b' }] } }] }))
    expect(await askAi({ GEMINI_API_KEY: 'k' }, input, null, fetchImpl)).toBe('b')
  })

  it('throws when every Gemini model fails', async () => {
    const fetchImpl = async () => reply({}, 500)
    await expect(askAi({ GEMINI_API_KEY: 'k' }, input, null, fetchImpl)).rejects.toThrow('500')
  })

  it('supports OpenAI-compatible providers', async () => {
    const fetchImpl = async () => reply({ choices: [{ message: { content: 'yes' } }] })
    expect(await askAi({ LLM_API_KEY: 'k' }, input, null, fetchImpl)).toBe('yes')
    await expect(
      askAi({ OPENAI_API_KEY: 'k' }, input, null, async () => reply({})),
    ).rejects.toThrow('empty')
  })
})

describe('weather client', () => {
  const ok = async (url) =>
    reply({
      current: url.includes('air-quality')
        ? { pm2_5: 88.6, pm10: 120.2 }
        : { temperature_2m: 21, relative_humidity_2m: 80, wind_speed_10m: 3, weather_code: 45 },
    })

  it('reads, caches and then expires results', async () => {
    let time = 0
    const fetchImpl = vi.fn(ok)
    const getLive = createWeatherClient({ fetchImpl, now: () => time })
    expect(await getLive('kolkata')).toMatchObject({ pm25: 89, condition: 'Fog', usAqi: null })
    await getLive('kolkata')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    time = 6 * 60 * 1000
    await getLive('kolkata')
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  it('keeps air quality when the forecast service times out, and retries later', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchImpl = vi.fn(async (url) => {
      if (!url.includes('air-quality')) throw new DOMException('slow', 'TimeoutError')
      return reply({ current: { pm2_5: 26.8 } })
    })
    const getLive = createWeatherClient({ fetchImpl })
    expect(await getLive('kolkata')).toMatchObject({ pm25: 27, temp: null })
    await getLive('kolkata')
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  it('returns null instead of inventing readings', async () => {
    const down = createWeatherClient({ fetchImpl: async () => reply({}, 500) })
    expect(await down('mumbai')).toBeNull()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = createWeatherClient({ fetchImpl: async () => Promise.reject(new Error('net')) })
    expect(await broken('mumbai')).toBeNull()
  })

  it.each([
    [null, 50, null],
    [3, 80, /inversion/],
    [3, 40, /Poor/],
    [20, 40, /Good/],
    [10, 40, /Moderate/],
  ])('describes wind %s and humidity %s', (wind, humidity, expected) => {
    const result = describeDispersion(wind, humidity)
    if (expected) expect(result).toMatch(expected)
    else expect(result).toBeNull()
  })
})

describe('rate limiter', () => {
  it('blocks over the limit and resets after the window', () => {
    let time = 0
    const isAllowed = createRateLimiter({ limit: 2, windowMs: 10, now: () => time })
    expect([isAllowed('a'), isAllowed('a'), isAllowed('a'), isAllowed('b')]).toEqual([
      true,
      true,
      false,
      true,
    ])
    time = 10
    expect(isAllowed('a')).toBe(true)
  })
})
