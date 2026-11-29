export const CITIES = {
  kolkata: { name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
  howrah: { name: 'Howrah', lat: 22.5958, lon: 88.2636 },
  'delhi ncr': { name: 'Delhi NCR', lat: 28.6139, lon: 77.209 },
  mumbai: { name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  bengaluru: { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
}

const GROUPS = ['children', 'elderly', 'asthma']
const COMMUTES = ['petrol', 'diesel', 'moto', 'bus', 'ev', 'rail', 'active']
const MAX_QUESTION = 500

const clamp = (value, min, max) => Math.min(Math.max(Number(value) || 0, min), max)

/**
 * Allow-lists every field so that nothing unexpected reaches upstream services.
 * Returns `{ input }` on success or `{ error }` with a client-safe message.
 */
export function parseRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'JSON object body is required' }
  }
  const question = typeof body.question === 'string' ? body.question.trim() : ''
  if (!question) return { error: 'question is required' }
  if (question.length > MAX_QUESTION) return { error: 'question is too long' }

  const cityKey = String(body.city || 'Kolkata')
    .trim()
    .toLowerCase()
  if (!Object.hasOwn(CITIES, cityKey)) return { error: 'unsupported city' }

  const profile = body.profile && typeof body.profile === 'object' ? body.profile : {}
  return {
    input: {
      question,
      cityKey,
      city: CITIES[cityKey].name,
      pm25: clamp(body.pm25, 0, 1000),
      profile: {
        household: Math.round(clamp(profile.household, 1, 20)),
        groups: GROUPS.filter((g) => Array.isArray(profile.groups) && profile.groups.includes(g)),
        commute: COMMUTES.includes(profile.commute) ? profile.commute : 'petrol',
        km: clamp(profile.km, 0, 500),
      },
    },
  }
}
