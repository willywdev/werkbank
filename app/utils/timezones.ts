import type { CivilDate } from './date'
import { zonedParts, zonedTimeToDate } from './timestamp'

/**
 * Meeting planner: the 24 hours of a day in a reference time zone, and what
 * time each of them is in other zones.
 */

export interface ZoneHour {
  hour: number
  minute: number
  /** Calendar day relative to the reference date: -1, 0 or +1. */
  dayShift: number
}

/** Instants for every full hour of the day in the reference zone (23 or 25 hours on DST change days). */
export function hoursOfDay(date: CivilDate, timeZone: string): Date[] {
  const start = zonedTimeToDate({ ...date, hour: 0, minute: 0, second: 0, millisecond: 0 }, timeZone).getTime()
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + 1))
  const end = zonedTimeToDate({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate(), hour: 0, minute: 0, second: 0, millisecond: 0 }, timeZone).getTime()
  const hours: Date[] = []
  for (let t = start; t < end; t += 3_600_000) hours.push(new Date(t))
  return hours
}

export function zoneHour(instant: Date, timeZone: string, reference: CivilDate): ZoneHour {
  const p = zonedParts(instant, timeZone)
  const dayShift = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(reference.year, reference.month - 1, reference.day)) / 86_400_000)
  return { hour: p.hour, minute: p.minute, dayShift }
}

export function isWorkingHour(hour: ZoneHour, start: number, end: number): boolean {
  return hour.hour >= start && hour.hour < end
}

/** Short label for a time zone such as “Europe/Berlin” → “Berlin”. */
export function zoneLabel(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ')
}

export function allTimeZones(): string[] {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return zones.includes('UTC') ? zones : ['UTC', ...zones]
}
