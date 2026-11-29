import { GUIDELINES, IAQ, TRANSPORT, WINTER_DAYS } from '@/data'

/** Rough indoor PM2.5 estimate for the selected interventions. */
export function indoorPm(pm25, enabled) {
  const active = IAQ.hacks.filter((h) => enabled[h.id])
  const shell = active.find((h) => h.type === 'seal')?.factor ?? IAQ.openFactor
  const filter = active
    .filter((h) => h.type === 'filter')
    .map((h) => h.factor)
    .sort((a, b) => a - b)
    .reduce((total, factor, i) => total * (i ? 1 - (1 - factor) / 2 : factor), 1)
  const sources = IAQ.hacks
    .filter((h) => h.type === 'source' && !enabled[h.id])
    .reduce((sum, h) => sum + h.add, 0)
  return Math.round(pm25 * shell * filter + sources * filter)
}

export const guidelineLines = [
  { y: GUIDELINES.who, label: `WHO ${GUIDELINES.who}` },
  { y: GUIDELINES.naaqs, label: `India NAAQS ${GUIDELINES.naaqs}` },
]

export const transportById = (id) => TRANSPORT.find((t) => t.id === id)

export const winterKg = (gramsPerKm, km) => (gramsPerKm * km * WINTER_DAYS) / 1000

export function commuteSwitch(fromId, toId, km) {
  const from = transportById(fromId)
  const to = transportById(toId)
  return {
    from,
    to,
    saved: winterKg(from.g - to.g, km),
    percent: from.g ? Math.round(((from.g - to.g) / from.g) * 100) : 0,
  }
}

export function rwaNotice({ city, pm25, band, families, km, from, to, saved }) {
  const impact =
    saved > 0
      ? `If ${families} families each switch one ${km} km/day commute from ${from.name.toLowerCase()} to ${to.name.toLowerCase()}, we avoid about ${((saved * families) / 1000).toFixed(1)} t CO2 over ${WINTER_DAYS} winter days (estimate).\n`
      : ''
  return `RWA Clean-Air Notice — ${city}
Current PM2.5: ${pm25} µg/m³ (AQI ${band.aqi}, ${band.name}).
${impact}Please:
1. No burning of leaves or garbage.
2. Switch off engines while waiting at gates.
3. Share rides or use public transport.
4. Check on children, elderly and asthmatic neighbours.`
}
