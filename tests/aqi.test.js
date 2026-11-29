import { describe, expect, it } from 'vitest'
import { toAqi } from '../shared/aqi.js'

describe('toAqi', () => {
  it.each([
    [0, 0, 'Good'],
    [30, 50, 'Good'],
    [31, 51, 'Satisfactory'],
    [60, 100, 'Satisfactory'],
    [61, 101, 'Moderate'],
    [91, 201, 'Poor'],
    [121, 301, 'Very Poor'],
    [251, 401, 'Severe'],
    [999, 500, 'Severe'],
  ])('maps PM2.5 %i to AQI %i (%s)', (pm25, aqi, name) => {
    expect(toAqi(pm25)).toMatchObject({ aqi, name })
  })

  it('treats invalid or negative input as zero', () => {
    expect(toAqi('abc').aqi).toBe(0)
    expect(toAqi(-5).aqi).toBe(0)
  })
})
