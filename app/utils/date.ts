/** A calendar date without time or time zone. Month is 1–12. */
export interface CivilDate {
  year: number
  month: number
  day: number
}

const MS_PER_DAY = 86_400_000

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!
}

export function parseIsoDate(input: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim())
  if (!match) throw new Error('Use the format YYYY-MM-DD.')
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
  if (date.year < 1) throw new Error('The year must be 0001 or later.')
  if (date.month < 1 || date.month > 12) throw new Error('The month must be between 01 and 12.')
  const max = daysInMonth(date.year, date.month)
  if (date.day < 1 || date.day > max) throw new Error(`This month has only ${max} days.`)
  return date
}

export function formatIsoDate(date: CivilDate): string {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

/** Days since 1970-01-01 (proleptic Gregorian calendar). */
export function toDayNumber(date: CivilDate): number {
  const d = new Date(0)
  d.setUTCFullYear(date.year, date.month - 1, date.day)
  return Math.round(d.getTime() / MS_PER_DAY)
}

export function fromDayNumber(dayNumber: number): CivilDate {
  const d = new Date(dayNumber * MS_PER_DAY)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: CivilDate): number {
  // 1970-01-01 was a Thursday (4).
  return ((((toDayNumber(date) + 3) % 7) + 7) % 7) + 1
}

export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function weekdayName(date: CivilDate): string {
  return WEEKDAY_NAMES[isoWeekday(date) - 1]!
}

export function dayOfYear(date: CivilDate): number {
  return toDayNumber(date) - toDayNumber({ year: date.year, month: 1, day: 1 }) + 1
}

/** Adds whole months; the day is clamped to the end of a shorter month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: CivilDate, months: number): CivilDate {
  const index = date.year * 12 + (date.month - 1) + months
  const year = Math.floor(index / 12)
  const month = index - year * 12 + 1
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) }
}

export interface Duration {
  years?: number
  months?: number
  weeks?: number
  days?: number
}

/** Adds years and months first (with clamping), then weeks and days. */
export function addDuration(date: CivilDate, duration: Duration, direction: 1 | -1 = 1): CivilDate {
  const { years = 0, months = 0, weeks = 0, days = 0 } = duration
  const shifted = addMonths(date, direction * (years * 12 + months))
  const result = fromDayNumber(toDayNumber(shifted) + direction * (weeks * 7 + days))
  if (result.year < 1 || result.year > 9999) throw new Error('The result is outside the years 0001–9999.')
  return result
}

/** Counts Monday–Friday in the day-number range [start, end). */
export function countWeekdays(start: number, end: number): number {
  if (end <= start) return 0
  const total = end - start
  let count = Math.floor(total / 7) * 5
  const firstWeekday = ((((start + 3) % 7) + 7) % 7) + 1
  for (let i = 0; i < total % 7; i++) {
    const weekday = ((firstWeekday - 1 + i) % 7) + 1
    if (weekday <= 5) count++
  }
  return count
}

export interface DateDifference {
  /** True when the end date lies before the start date; all values are then given as positive amounts. */
  negative: boolean
  days: number
  weeks: number
  remainingDays: number
  years: number
  months: number
  monthDays: number
  totalMonths: number
  weekdays: number
  weekendDays: number
}

export function diffDates(start: CivilDate, end: CivilDate, includeEndDate = false): DateDifference {
  let a = start
  let b = end
  const negative = toDayNumber(b) < toDayNumber(a)
  if (negative) [a, b] = [b, a]

  let totalMonths = (b.year - a.year) * 12 + (b.month - a.month)
  if (totalMonths > 0 && toDayNumber(addMonths(a, totalMonths)) > toDayNumber(b)) totalMonths--
  const anchor = addMonths(a, totalMonths)

  const startDay = toDayNumber(a)
  const endDay = toDayNumber(b) + (includeEndDate ? 1 : 0)
  const days = endDay - startDay
  const weekdays = countWeekdays(startDay, endDay)
  return {
    negative,
    days,
    weeks: Math.floor(days / 7),
    remainingDays: days % 7,
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    monthDays: endDay - toDayNumber(anchor),
    totalMonths,
    weekdays,
    weekendDays: days - weekdays
  }
}

export interface IsoWeek {
  /** The ISO week-numbering year, which can differ from the calendar year around New Year. */
  year: number
  week: number
}

export function isoWeek(date: CivilDate): IsoWeek {
  // The Thursday of the same week decides the year.
  const thursday = fromDayNumber(toDayNumber(date) + 4 - isoWeekday(date))
  const week = Math.floor((dayOfYear(thursday) - 1) / 7) + 1
  return { year: thursday.year, week }
}

export function weeksInIsoYear(year: number): number {
  return isoWeek({ year, month: 12, day: 28 }).week
}

/** Monday and Sunday of an ISO week. */
export function isoWeekRange(year: number, week: number): { start: CivilDate, end: CivilDate } {
  const max = weeksInIsoYear(year)
  if (!Number.isInteger(week) || week < 1 || week > max) throw new Error(`${year} has weeks 1 to ${max}.`)
  const jan4 = { year, month: 1, day: 4 }
  const mondayWeek1 = toDayNumber(jan4) - (isoWeekday(jan4) - 1)
  const start = mondayWeek1 + (week - 1) * 7
  return { start: fromDayNumber(start), end: fromDayNumber(start + 6) }
}
