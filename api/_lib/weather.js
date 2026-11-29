import { CITIES } from './validate.js'

const CACHE_MS = 5 * 60 * 1000
const TIMEOUT_MS = 6000

const CONDITIONS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  80: 'Rain showers',
  95: 'Thunderstorm',
}

export function describeDispersion(windSpeed, humidity) {
  if (windSpeed == null) return null
  if (windSpeed < 5 && humidity > 70) return 'High inversion risk: calm, humid air traps smog'
  if (windSpeed < 5) return 'Poor dispersion: very little wind'
  if (windSpeed > 15) return 'Good dispersion: wind is clearing pollutants'
  return 'Moderate dispersion'
}

const rounded = (value) => (typeof value === 'number' ? Math.round(value) : null)

/**
 * Creates a cached Open-Meteo reader. Missing readings stay `null`; they are never
 * replaced with made-up defaults.
 */
export function createWeatherClient({ fetchImpl = fetch, now = Date.now } = {}) {
  const cache = new Map()

  // One service failing must not discard the other's readings.
  async function readCurrent(label, url) {
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (res.ok) return (await res.json()).current ?? {}
      console.error(`${label} lookup failed: HTTP ${res.status}`)
    } catch (err) {
      console.error(`${label} lookup failed: ${err.name}`)
    }
    return {}
  }

  return async function getLive(cityKey) {
    const hit = cache.get(cityKey)
    if (hit && now() - hit.at < CACHE_MS) return hit.data

    const { name, lat, lon } = CITIES[cityKey]
    const at = `latitude=${lat}&longitude=${lon}`
    const [weather, air] = await Promise.all([
      readCurrent(
        'Weather',
        `https://api.open-meteo.com/v1/forecast?${at}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`,
      ),
      readCurrent(
        'Air quality',
        `https://air-quality-api.open-meteo.com/v1/air-quality?${at}&current=pm10,pm2_5,us_aqi`,
      ),
    ])
    const data = {
      city: name,
      temp: weather.temperature_2m ?? null,
      apparentTemp: weather.apparent_temperature ?? null,
      humidity: weather.relative_humidity_2m ?? null,
      windSpeed: weather.wind_speed_10m ?? null,
      condition: CONDITIONS[weather.weather_code] ?? null,
      pm25: rounded(air.pm2_5),
      pm10: rounded(air.pm10),
      usAqi: air.us_aqi ?? null,
      stagnation: describeDispersion(weather.wind_speed_10m, weather.relative_humidity_2m),
    }
    if (data.temp == null && data.pm25 == null) return null
    // Cache only complete results so a failed half is retried on the next request.
    if (data.temp != null && data.pm25 != null) cache.set(cityKey, { at: now(), data })
    return data
  }
}
