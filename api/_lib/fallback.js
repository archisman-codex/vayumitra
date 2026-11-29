import { toAqi } from '../../shared/aqi.js'

const TOPICS = [
  {
    match: /walk|run|exercise|outdoor/,
    tip: (high) =>
      high
        ? 'Avoid outdoor exercise; if you must go out, choose 12–4 PM and wear a well-fitted N95.'
        : 'Best outdoor window is 12–4 PM, away from busy roads.',
  },
  {
    match: /purifier|diy|merv|filter/,
    tip: () =>
      'Tape a MERV-13 filter to the intake side of a box fan, or run a HEPA unit, in a closed room.',
  },
  {
    match: /fume|indoor|cook|incense|hidden/,
    tip: () =>
      'Run the kitchen exhaust while cooking; stop incense, dhoop, mosquito coils and candles.',
  },
  {
    match: /commute|metro|bus|car|travel/,
    tip: (_high, profile) =>
      `For your ${profile.km} km a day, prefer metro or bus; in a car, keep windows up with AC on recirculate.`,
  },
]

const defaultTip = (high) =>
  high
    ? 'Keep windows closed in the morning and evening; air rooms briefly at midday.'
    : 'Plan errands around midday and air rooms when readings drop.'

function weatherLine(live) {
  const parts = [
    live.condition,
    live.temp != null && `${live.temp}°C`,
    live.humidity != null && `${live.humidity}% humidity`,
    live.windSpeed != null && `wind ${live.windSpeed} km/h`,
  ].filter(Boolean)
  return parts.length ? `Weather now: ${parts.join(', ')}.` : null
}

/** Deterministic advice used when no AI provider is configured or reachable. */
export function fallbackAdvice({ city, pm25, profile, question }, live) {
  const reading = live?.pm25 ?? pm25
  const { aqi, name } = toAqi(reading)
  const high = aqi > 200
  const topic = TOPICS.find((t) => t.match.test(question.toLowerCase()))

  const lines = [
    live && weatherLine(live),
    `${live?.pm25 != null ? 'Modelled live' : 'Your selected'} PM2.5 ${reading} µg/m³, AQI ${aqi} (${name}).`,
    live?.stagnation && `${live.stagnation}.`,
    (topic?.tip ?? defaultTip)(high, profile),
    profile.groups.includes('asthma')
      ? 'Asthma: keep your reliever handy, follow your action plan, and get urgent care for breathing difficulty.'
      : profile.groups.length > 0 &&
        `Take extra care with ${profile.groups.join(' and ')}: shorten time outdoors.`,
  ].filter(Boolean)

  return [`${city} briefing:`, ...lines.map((line) => `• ${line}`)].join('\n')
}
