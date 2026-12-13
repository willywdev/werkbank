import { describe, expect, it } from 'vitest'
import {
  addDuration, addMonths, countWeekdays, dayOfYear, diffDates, formatIsoDate, fromDayNumber, isoWeek, isoWeekRange,
  isoWeekday, parseIsoDate, toDayNumber, weekdayName, weeksInIsoYear
} from '../app/utils/date'

const d = (s: string) => parseIsoDate(s)
const f = formatIsoDate

describe('parsing and day numbers', () => {
  it('parses and validates ISO dates', () => {
    expect(d('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 })
    expect(() => d('2023-02-29')).toThrow(/28 days/)
    expect(() => d('2024-00-10')).toThrow(/month/)
    expect(() => d('0000-01-01')).toThrow(/year/)
    expect(() => d('24-1-1')).toThrow(/format/)
  })

  it('round-trips day numbers, including years before 100', () => {
    expect(toDayNumber(d('1970-01-01'))).toBe(0)
    expect(toDayNumber(d('2000-03-01'))).toBe(11017)
    for (const s of ['0001-01-01', '0099-12-31', '1600-02-29', '9999-12-31']) expect(f(fromDayNumber(toDayNumber(d(s))))).toBe(s)
  })

  it('knows weekdays and day of year', () => {
    expect(isoWeekday(d('1970-01-01'))).toBe(4)
    expect(weekdayName(d('2024-12-24'))).toBe('Tuesday')
    expect(weekdayName(d('1969-12-28'))).toBe('Sunday')
    expect(dayOfYear(d('2024-12-31'))).toBe(366)
  })
})

describe('adding', () => {
  it('clamps to the end of the month', () => {
    expect(f(addMonths(d('2024-01-31'), 1))).toBe('2024-02-29')
    expect(f(addMonths(d('2023-01-31'), 1))).toBe('2023-02-28')
    expect(f(addMonths(d('2024-03-31'), -1))).toBe('2024-02-29')
    expect(f(addMonths(d('2024-02-29'), 12))).toBe('2025-02-28')
  })

  it('adds and subtracts durations', () => {
    expect(f(addDuration(d('2024-01-01'), { days: 100 }))).toBe('2024-04-10')
    expect(f(addDuration(d('2024-01-31'), { months: 1, days: 1 }))).toBe('2024-03-01')
    expect(f(addDuration(d('2024-03-01'), { weeks: 2 }, -1))).toBe('2024-02-16')
    expect(f(addDuration(d('2024-12-31'), { years: 1, months: 2 }))).toBe('2026-02-28')
    expect(() => addDuration(d('9999-12-31'), { days: 1 })).toThrow(/outside/)
  })
})

describe('diffDates', () => {
  it('computes days, weeks and a calendar breakdown', () => {
    expect(diffDates(d('2024-01-15'), d('2025-03-20'))).toMatchObject({
      negative: false, days: 430, weeks: 61, remainingDays: 3, years: 1, months: 2, monthDays: 5, totalMonths: 14
    })
  })

  it('handles month ends and negative ranges', () => {
    expect(diffDates(d('2024-01-31'), d('2024-02-29'))).toMatchObject({ months: 1, monthDays: 0 })
    expect(diffDates(d('2023-01-31'), d('2023-02-27'))).toMatchObject({ months: 0, monthDays: 27 })
    expect(diffDates(d('2024-12-25'), d('2024-12-01'))).toMatchObject({ negative: true, days: 24 })
  })

  it('counts weekdays, optionally including the end date', () => {
    // Monday 2024-12-02 to Monday 2024-12-09: five weekdays, plus the end Monday when included.
    expect(diffDates(d('2024-12-02'), d('2024-12-09'))).toMatchObject({ days: 7, weekdays: 5, weekendDays: 2 })
    expect(diffDates(d('2024-12-02'), d('2024-12-09'), true)).toMatchObject({ days: 8, weekdays: 6 })
    expect(diffDates(d('2024-12-07'), d('2024-12-07'), true)).toMatchObject({ days: 1, weekdays: 0, weekendDays: 1 })
  })

  it('counts weekdays across arbitrary ranges', () => {
    const naive = (a: number, b: number) => {
      let n = 0
      for (let i = a; i < b; i++) if (isoWeekday(fromDayNumber(i)) <= 5) n++
      return n
    }
    for (let start = -10; start < 10; start++) {
      for (let length = 0; length < 30; length++) expect(countWeekdays(start, start + length)).toBe(naive(start, start + length))
    }
  })
})

describe('ISO weeks', () => {
  it('computes week numbers around New Year', () => {
    expect(isoWeek(d('2024-12-30'))).toEqual({ year: 2025, week: 1 })
    expect(isoWeek(d('2021-01-03'))).toEqual({ year: 2020, week: 53 })
    expect(isoWeek(d('2026-12-13'))).toEqual({ year: 2026, week: 50 })
  })

  it('knows years with 53 weeks', () => {
    expect(weeksInIsoYear(2020)).toBe(53)
    expect(weeksInIsoYear(2026)).toBe(53)
    expect(weeksInIsoYear(2024)).toBe(52)
  })

  it('finds the dates of a week', () => {
    const range = isoWeekRange(2025, 1)
    expect([f(range.start), f(range.end)]).toEqual(['2024-12-30', '2025-01-05'])
    expect(() => isoWeekRange(2024, 53)).toThrow(/weeks 1 to 52/)
  })
})
