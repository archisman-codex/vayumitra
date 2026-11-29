const MAX_TRACKED = 5000

/**
 * Fixed-window limiter held in memory. On serverless hosting each instance counts
 * separately, so this slows abuse but is not a global quota.
 */
export function createRateLimiter({ limit = 20, windowMs = 60_000, now = Date.now } = {}) {
  const hits = new Map()
  return function isAllowed(key) {
    const time = now()
    const entry = hits.get(key)
    if (!entry || time - entry.start >= windowMs) {
      if (hits.size >= MAX_TRACKED) hits.clear()
      hits.set(key, { start: time, count: 1 })
      return true
    }
    entry.count += 1
    return entry.count <= limit
  }
}
