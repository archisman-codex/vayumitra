const { LLM_API_KEY, LLM_BASE_URL = 'https://api.openai.com/v1', LLM_MODEL = 'gpt-4o-mini' } = process.env

const SYSTEM = 'You are VayuMitra, an Indian winter-smog assistant. Reply in 3-5 short actionable bullets, under 130 words, grounded in CPCB, WHO, US EPA and EEA guidance. Use the user context. Do not invent measurements or diagnose; for breathing distress, say to seek medical care.'

const text = (v, max) => String(v ?? '').slice(0, max)
const num = (v, max) => Math.min(Math.max(Number(v) || 0, 0), max)

function fallback({ city, pm25, aqi, profile, question }) {
  const q = question.toLowerCase()
  const high = aqi > 200
  const groups = Array.isArray(profile.groups) ? profile.groups : []
  let tips
  if (/walk|run|exercise|outdoor|window of/.test(q))
    tips = [
      'Pick roughly 12–4 PM, when mixing usually disperses smog; check a live monitor first.',
      high ? 'Keep it light and short, or move exercise indoors.' : 'Stay on park paths away from main roads.',
    ]
  else if (/purifier|diy|merv|filter/.test(q))
    tips = [
      'Tape a MERV-13 filter to the intake side of a box fan, airflow arrow pointing into the fan.',
      'Run it in the closed bedroom; replace the filter when it turns grey. Never leave a damaged or overheating fan running.',
    ]
  else if (/fume|indoor|cook|incense|hidden/.test(q))
    tips = [
      'Run the kitchen exhaust during and after cooking; keep lids on.',
      'Stop incense, dhoop, mosquito coils, candles and indoor smoking.',
      'An air purifier does not remove carbon monoxide; vent gas appliances.',
    ]
  else if (/commute|metro|bus|car|travel/.test(q))
    tips = [
      `You travel about ${num(profile.km, 500)} km a day; shifting car trips to metro or bus cuts CO2 per passenger-km.`,
      high ? 'Wear a well-fitted N95 on roadside legs; in a car, keep windows up with AC on recirculate.' : 'Prefer routes away from heavy traffic.',
    ]
  else
    tips = [
      high ? 'Limit outdoor exertion and wear a well-fitted N95 outside.' : 'Plan outdoor activity for midday.',
      'Keep windows closed in morning and evening peaks; ventilate briefly when readings drop.',
    ]
  if (groups.includes('asthma')) tips.push('Asthma: keep your reliever handy, follow your action plan, and get urgent care for breathing distress.')
  else if (groups.length) tips.push(`Extra caution for ${groups.join(' and ')}: shorten time outdoors.`)
  return [`${city}: PM2.5 ${pm25} µg/m³, AQI ${aqi}.`, ...tips.map((t) => `• ${t}`)].join('\n')
}

async function askLlm(input) {
  const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${LLM_API_KEY}` },
    body: JSON.stringify({
      model: LLM_MODEL,
      max_tokens: 180,
      temperature: 0.3,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: JSON.stringify(input) },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) throw new Error(`LLM ${res.status}`)
  const answer = (await res.json()).choices?.[0]?.message?.content?.trim()
  if (!answer) throw new Error('LLM empty reply')
  return answer
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method === 'GET') {
    return res.status(200).json({ status: 'ok', service: 'vayumitra-advisor-api' })
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      body = {}
    }
  }
  const b = body ?? {}

  const input = {
    city: text(b.city, 60) || 'Kolkata',
    pm25: num(b.pm25, 1000),
    aqi: num(b.aqi, 500),
    profile: typeof b.profile === 'object' && b.profile ? b.profile : {},
    question: text(b.question, 500).trim(),
  }

  if (!input.question) {
    return res.status(400).json({ error: 'question is required' })
  }

  if (LLM_API_KEY) {
    try {
      const answer = await askLlm(input)
      return res.status(200).json({ answer, source: 'llm' })
    } catch (err) {
      console.error('LLM API Error:', err.message)
    }
  }

  return res.status(200).json({ answer: fallback(input), source: 'local' })
}
