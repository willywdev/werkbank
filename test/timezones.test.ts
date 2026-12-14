import { describe, expect, it } from 'vitest'
import { hoursOfDay, isWorkingHour, zoneHour, zoneLabel } from '../app/utils/timezones'

describe('time zone planner', () => {
  const date = { year: 2026, month: 6, day: 15 }

  it('lists the hours of a day in the reference zone', () => {
    const hours = hoursOfDay(date, 'Europe/Berlin')
    expect(hours).toHaveLength(24)
    expect(hours[0]!.toISOString()).toBe('2026-06-14T22:00:00.000Z')
  })

  it('has 23 hours on the day DST starts', () => {
    expect(hoursOfDay({ year: 2026, month: 3, day: 29 }, 'Europe/Berlin')).toHaveLength(23)
  })

  it('shows the time in other zones with a day shift', () => {
    const [midnight] = hoursOfDay(date, 'Europe/Berlin')
    expect(zoneHour(midnight!, 'America/New_York', date)).toEqual({ hour: 18, minute: 0, dayShift: -1 })
    expect(zoneHour(midnight!, 'Asia/Kolkata', date)).toEqual({ hour: 3, minute: 30, dayShift: 0 })
  })

  it('labels zones and checks working hours', () => {
    expect(zoneLabel('America/Los_Angeles')).toBe('Los Angeles')
    expect(isWorkingHour({ hour: 9, minute: 0, dayShift: 0 }, 9, 17)).toBe(true)
    expect(isWorkingHour({ hour: 17, minute: 0, dayShift: 0 }, 9, 17)).toBe(false)
  })
})
