/** CPCB PM2.5 breakpoints. `c` is concentration (µg/m³), `i` is the matching AQI range. */
export const AQI_BANDS = [
  { name: 'Good', c: [0, 30], i: [0, 50], tone: 'good' },
  { name: 'Satisfactory', c: [31, 60], i: [51, 100], tone: 'good' },
  { name: 'Moderate', c: [61, 90], i: [101, 200], tone: 'mid' },
  { name: 'Poor', c: [91, 120], i: [201, 300], tone: 'mid' },
  { name: 'Very Poor', c: [121, 250], i: [301, 400], tone: 'bad' },
  { name: 'Severe', c: [251, 380], i: [401, 500], tone: 'bad' },
]

/** PM2.5 sub-index and its CPCB band, clamped to 0-500. */
export function toAqi(pm25) {
  const value = Math.max(0, Math.round(Number(pm25) || 0))
  const band = AQI_BANDS.find((b) => value <= b.c[1]) ?? AQI_BANDS.at(-1)
  const [cLow, cHigh] = band.c
  const [iLow, iHigh] = band.i
  const clamped = Math.min(Math.max(value, cLow), cHigh)
  const aqi = Math.round(iLow + ((clamped - cLow) * (iHigh - iLow)) / (cHigh - cLow))
  return { ...band, aqi }
}
