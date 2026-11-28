const {
  GEMINI_API_KEY,
  OPENAI_API_KEY,
  LLM_API_KEY = GEMINI_API_KEY || OPENAI_API_KEY,
  LLM_BASE_URL = GEMINI_API_KEY && !process.env.LLM_BASE_URL
    ? 'https://generativelanguage.googleapis.com/v1beta'
    : (process.env.LLM_BASE_URL || 'https://api.openai.com/v1'),
  // Dynamically choose a working Gemini model if an API key is present.
  LLM_MODEL = (function () {
    if (process.env.LLM_MODEL) return process.env.LLM_MODEL;
    if (!GEMINI_API_KEY) return 'gpt-4o-mini';
    const preferred = 'gemini-2.5-flash';
    return preferred;
  })(),
} = process.env

const SYSTEM = `You are VayuMitra, an expert Indian winter-smog and meteorological health assistant.
Always use the provided real-time weather and air quality observations. Reply in 3-5 structured, actionable bullet points (under 160 words), explaining:
1. Current live weather conditions (temp, humidity, wind) and PM2.5/AQI severity.
2. Smog dispersion dynamics (thermal inversion, wind stagnation).
3. Practical actionable advice (best walk window, mask usage, indoor ventilation, precautions for asthma/children/elderly).
Never invent false measurements. For breathing distress, instruct seeking medical attention.`

const text = (v, max) => String(v ?? '').slice(0, max)
const num = (v, max) => Math.min(Math.max(Number(v) || 0, 0), max)

const CITY_COORDS = {
  kolkata: { lat: 22.5726, lon: 88.3639, name: 'Kolkata' },
  howrah: { lat: 22.5958, lon: 88.2636, name: 'Howrah' },
  delhi: { lat: 28.6139, lon: 77.2090, name: 'Delhi NCR' },
  mumbai: { lat: 19.0760, lon: 72.8777, name: 'Mumbai' },
  bengaluru: { lat: 12.9716, lon: 77.5946, name: 'Bengaluru' },
}

function getCpcbBand(pm25) {
  if (pm25 <= 30) return { name: 'Good', aqi: Math.round(pm25 * 50 / 30) }
  if (pm25 <= 60) return { name: 'Satisfactory', aqi: Math.round(51 + (pm25 - 31) * 49 / 29) }
  if (pm25 <= 90) return { name: 'Moderate', aqi: Math.round(101 + (pm25 - 61) * 99 / 29) }
  if (pm25 <= 120) return { name: 'Poor', aqi: Math.round(201 + (pm25 - 91) * 99 / 29) }
  if (pm25 <= 250) return { name: 'Very Poor', aqi: Math.round(301 + (pm25 - 121) * 99 / 129) }
  return { name: 'Severe', aqi: Math.min(Math.round(401 + (pm25 - 251) * 99 / 129), 500) }
}

async function fetchLiveWeatherAndAqi(cityName) {
  try {
    const key = String(cityName || '').trim().toLowerCase()
    let coords = CITY_COORDS[key] || Object.values(CITY_COORDS).find((c) => key.includes(c.name.toLowerCase()))

    if (!coords && cityName) {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1`,
        { signal: AbortSignal.timeout(4000) }
      )
      if (geoRes.ok) {
        const geoData = await geoRes.json()
        if (geoData?.results?.[0]) {
          const r = geoData.results[0]
          coords = { lat: r.latitude, lon: r.longitude, name: `${r.name}${r.admin1 ? ', ' + r.admin1 : ''}` }
        }
      }
    }

    if (!coords) coords = CITY_COORDS.kolkata

    const [wRes, aqRes] = await Promise.all([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m`,
        { signal: AbortSignal.timeout(4000) }
      ),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${coords.lat}&longitude=${coords.lon}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi`,
        { signal: AbortSignal.timeout(4000) }
      ),
    ])

    const wData = wRes.ok ? await wRes.json() : null
    const aqData = aqRes.ok ? await aqRes.json() : null

    const curW = wData?.current || {}
    const curAq = aqData?.current || {}

    const weatherCodes = {
      0: 'Clear sky',
      1: 'Mainly clear',
      2: 'Partly cloudy',
      3: 'Overcast',
      45: 'Hazy fog',
      48: 'Depositing rime fog',
      51: 'Light drizzle',
      53: 'Moderate drizzle',
      55: 'Dense drizzle',
      61: 'Slight rain',
      63: 'Moderate rain',
      65: 'Heavy rain',
      80: 'Rain showers',
      95: 'Thunderstorm',
    }

    const temp = curW.temperature_2m ?? 22
    const apparentTemp = curW.apparent_temperature ?? temp
    const humidity = curW.relative_humidity_2m ?? 65
    const windSpeed = curW.wind_speed_10m ?? 4.5
    const condition = weatherCodes[curW.weather_code] || 'Smoggy / Hazy'

    const pm25 = curAq.pm2_5 ? Math.round(curAq.pm2_5) : null
    const pm10 = curAq.pm10 ? Math.round(curAq.pm10) : null
    const usAqi = curAq.us_aqi ?? null

    let stagnation = 'Moderate dispersion'
    if (windSpeed < 5 && humidity > 70) {
      stagnation = 'High thermal inversion risk (calm winds & high humidity trapping smog near ground level)'
    } else if (windSpeed < 5) {
      stagnation = 'Poor pollutant dispersion due to low wind speed'
    } else if (windSpeed > 15) {
      stagnation = 'Active wind ventilation aiding smog dispersion'
    }

    return {
      city: coords.name,
      temp,
      apparentTemp,
      humidity,
      windSpeed,
      condition,
      pm25,
      pm10,
      usAqi,
      stagnation,
      live: true,
    }
  } catch (err) {
    console.error('Weather/AQI API error:', err.message)
    return null
  }
}

function fallback({ city, pm25, aqi, profile, question }, live) {
  const q = question.toLowerCase()
  const groups = Array.isArray(profile?.groups) ? profile.groups : []

  const effCity = live?.city || city
  const effPm25 = live?.pm25 ?? pm25
  const cpcb = getCpcbBand(effPm25)
  const effAqi = cpcb.aqi
  const high = effAqi > 200

  const bullets = []

  // Weather & AQI Summary
  if (live) {
    bullets.push(
      `🌤️ Live Weather: ${live.condition}, ${live.temp}°C (feels like ${live.apparentTemp}°C), ${live.humidity}% humidity, wind ${live.windSpeed} km/h.`
    )
    bullets.push(
      `🌫️ Air Quality: PM2.5 ${live.pm25} µg/m³ · PM10 ${live.pm10 ?? 'N/A'} µg/m³ · AQI ${effAqi} (${cpcb.name})${live.usAqi ? ` · US AQI ${live.usAqi}` : ''}.`
    )
    bullets.push(`🌬️ Inversion Dynamics: ${live.stagnation}.`)
  } else {
    bullets.push(`📍 Environmental Status: PM2.5 ${effPm25} µg/m³, AQI ${effAqi} (${cpcb.name}).`)
  }

  // Question-specific actionable advice
  if (/walk|run|exercise|outdoor|window of/.test(q)) {
    bullets.push(
      high
        ? '🏃 Activity Window: Avoid outdoor exercise; if essential, restrict to 12–4 PM when thermal mixing lifts surface smog, and wear a fitted N95.'
        : '🏃 Activity Window: Best outdoor window is 12–4 PM away from arterial traffic corridors.'
    )
  } else if (/purifier|diy|merv|filter/.test(q)) {
    bullets.push(
      '🌀 Air Filtration: Seal bedroom doors; tape a MERV-13 filter to the intake side of a box fan or run a HEPA unit continuously.'
    )
  } else if (/fume|indoor|cook|incense|hidden/.test(q)) {
    bullets.push(
      '🍳 Indoor Sources: Run kitchen exhaust during and after cooking; completely eliminate incense, dhoop, mosquito coils, and candles.'
    )
  } else if (/commute|metro|bus|car|travel/.test(q)) {
    bullets.push(
      `🚗 Commute: Shift ${num(profile?.km, 500)} km trips to metro or bus; keep car AC on internal recirculation with windows sealed.`
    )
  } else {
    bullets.push(
      high
        ? '⚠️ Action: Keep windows sealed during morning and evening inversions; ventilate briefly only during midday warmth.'
        : '🌿 Action: Plan daily errands midday; ventilate rooms when readings drop between 12–3 PM.'
    )
  }

  if (groups.includes('asthma')) {
    bullets.push('🫁 Asthma Alert: Keep reliever inhaler on hand, adhere to your action plan, and seek urgent care if experiencing breathing difficulty.')
  } else if (groups.length) {
    bullets.push(`🛡️ Vulnerable Care: Extra precautions for ${groups.join(' and ')}—strictly limit outdoor exposure.`)
  }

  return [`${effCity} Briefing:`, ...bullets.map((b) => `• ${b}`)].join('\n')
}

async function askLlm(input, live) {
  const effCity = live?.city || input.city
  const effPm25 = live?.pm25 ?? input.pm25
  const cpcb = getCpcbBand(effPm25)

  const payload = {
    location: effCity,
    real_time_weather: live
      ? {
          temperature_celsius: live.temp,
          feels_like_celsius: live.apparentTemp,
          humidity_percent: live.humidity,
          wind_speed_kmh: live.windSpeed,
          sky_condition: live.condition,
          pm25_ug_m3: live.pm25,
          pm10_ug_m3: live.pm10,
          cpcb_aqi: cpcb.aqi,
          cpcb_category: cpcb.name,
          inversion_risk: live.stagnation,
        }
      : { pm25_ug_m3: effPm25, aqi: input.aqi },
    user_profile: input.profile,
    user_question: input.question,
  }

  // Call Gemini generateContent endpoint with fallback models
  const modelsToTry = [
    LLM_MODEL, // primary model (may be unavailable)
    'gemini-3.5-flash-lite',
  ];
  let answer;
  for (const model of modelsToTry) {
    const url = `${LLM_BASE_URL}/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
    const body = {
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(payload) }] }],
      generationConfig: { maxOutputTokens: 200, temperature: 0.3 },
    };
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const err = await res.text();
        if (res.status === 404 || res.status === 503) continue; // try next model
        throw new Error(`Gemini API Error ${res.status}: ${err}`);
      }
      const data = await res.json();
      answer = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (answer) break;
    } catch (e) {
      // network or other error, try next model
      continue;
    }
  }
  if (!answer) throw new Error('All Gemini model attempts failed');
  return answer;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method === 'GET') {
    return res.status(200).json({ status: 'ok', service: 'vayumitra-weather-aqi-advisor' })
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
  console.log('GEMINI_API_KEY present:', !!process.env.GEMINI_API_KEY);

  // Fetch real-time live meteorological and AQI data
  const live = await fetchLiveWeatherAndAqi(input.city)

  if (GEMINI_API_KEY) {
    try {
      const answer = await askLlm(input, live)
      return res.status(200).json({ answer, source: 'ai-weather', live })
    } catch (err) {
      console.error('Gemini API Error:', err.message)
    }
  }

  return res.status(200).json({ answer: fallback(input, live), source: 'live-weather', live })
}
