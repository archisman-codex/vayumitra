import { describe, expect, it } from 'vitest'
import { commuteSwitch, indoorPm, rwaNotice, winterKg } from '@/lib/models'

describe('indoorPm', () => {
  it('applies the building shell and indoor sources', () => {
    expect(indoorPm(100, {})).toBe(129)
    expect(indoorPm(100, { seal: true, exhaust: true, incense: true })).toBe(58)
  })

  it('gives extra filters a smaller added benefit', () => {
    const one = indoorPm(100, { hepa: true })
    const two = indoorPm(100, { hepa: true, diy: true })
    expect(two).toBeLessThan(one)
    expect(two).toBeGreaterThan(one * 0.44)
  })
})

describe('commute maths', () => {
  it('calculates winter CO2 and savings', () => {
    expect(winterKg(100, 10)).toBe(120)
    const result = commuteSwitch('petrol', 'rail', 18)
    expect(Math.round(result.saved)).toBe(251)
    expect(result.percent).toBe(78)
  })

  it('avoids dividing by zero for cycling', () => {
    expect(commuteSwitch('active', 'rail', 10).percent).toBe(0)
  })

  it('omits the savings line when nothing is saved', () => {
    const base = {
      city: 'Kolkata',
      pm25: 105,
      band: { aqi: 249, name: 'Poor' },
      families: 10,
      km: 5,
    }
    expect(rwaNotice({ ...base, ...commuteSwitch('rail', 'petrol', 5) })).not.toContain('t CO2')
  })
})
