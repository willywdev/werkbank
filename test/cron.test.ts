import { describe, expect, it } from 'vitest'
import { describeCron, nextRuns, parseCron, summarizeFields } from '../app/utils/cron'

const describe_ = (expression: string) => describeCron(parseCron(expression))
const utcRuns = (expression: string, from: string, count = 3) =>
  nextRuns(parseCron(expression), new Date(from), { count, utc: true }).map(d => d.toISOString())

describe('parseCron', () => {
  it('expands lists, ranges, steps and names', () => {
    const s = parseCron('*/15 9-17/4 1,15 jan-mar MON-FRI')
    expect([...s.minute.values]).toEqual([0, 15, 30, 45])
    expect([...s.hour.values]).toEqual([9, 13, 17])
    expect([...s.dayOfMonth.values]).toEqual([1, 15])
    expect([...s.month.values]).toEqual([1, 2, 3])
    expect([...s.dayOfWeek.values]).toEqual([1, 2, 3, 4, 5])
  })

  it('supports a start value with a step and Sunday as 7', () => {
    expect([...parseCron('5/20 * * * 7').minute.values]).toEqual([5, 25, 45])
    expect([...parseCron('0 0 * * 7').dayOfWeek.values]).toEqual([0])
  })

  it('expands macros', () => {
    expect(parseCron('@daily').expression).toBe('0 0 * * *')
    expect(parseCron(' @HOURLY ').expression).toBe('0 * * * *')
  })

  it('reports errors clearly', () => {
    expect(() => parseCron('')).toThrow(/enter a cron/)
    expect(() => parseCron('* * * *')).toThrow(/five fields .* found 4/)
    expect(() => parseCron('0 * * * * *')).toThrow(/seconds are not supported/)
    expect(() => parseCron('60 * * * *')).toThrow(/minute must be between 0 and 59, got 60/)
    expect(() => parseCron('* * 0 * *')).toThrow(/day of month must be between 1 and 31/)
    expect(() => parseCron('* * * foo *')).toThrow(/Invalid month value “foo”/)
    expect(() => parseCron('5-1 * * * *')).toThrow(/runs backwards/)
    expect(() => parseCron('*/0 * * * *')).toThrow(/at least 1/)
    expect(() => parseCron('0 0 ? * MON')).toThrow(/Quartz/)
    expect(() => parseCron('0 0 L * *')).toThrow(/Quartz/)
    expect(() => parseCron('0 0 15W * *')).toThrow(/Quartz/)
    expect(() => parseCron('0 0 * * 5#3')).toThrow(/Quartz/)
    expect(() => parseCron('@sometimes')).toThrow(/Unknown macro/)
    expect(() => parseCron('1,,2 * * * *')).toThrow(/Invalid minute part/)
  })
})

describe('describeCron', () => {
  it('describes common schedules', () => {
    expect(describe_('* * * * *')).toBe('Every minute.')
    expect(describe_('*/5 * * * *')).toBe('Every 5 minutes.')
    expect(describe_('0 * * * *')).toBe('At minute 0 past every hour.')
    expect(describe_('30 */2 * * *')).toBe('At minute 30 past every 2nd hour.')
    expect(describe_('@daily')).toBe('At 00:00.')
    expect(describe_('0 9 * * 1-5')).toBe('At 09:00 on Monday through Friday.')
    expect(describe_('0,30 9,17 * * *')).toBe('At 09:00, 09:30, 17:00 and 17:30.')
    expect(describe_('0 0 1 * *')).toBe('At 00:00 on day 1 of the month.')
    expect(describe_('15 14 1 jan,jul *')).toBe('At 14:15 on day 1 of the month in January and July.')
    expect(describe_('0 12 13 * 5')).toBe('At 12:00 on day 13 of the month or on Friday.')
    expect(describe_('* 9-17 * * *')).toBe('Every minute during hour 09 through 17.')
    expect(describe_('0-10 9 * * *')).toBe('At minute 0 through 10 past hour 09.')
  })
})

describe('nextRuns', () => {
  it('finds the next runs strictly after the start time', () => {
    expect(utcRuns('0 9 * * 1-5', '2026-12-11T09:00:00Z')).toEqual([
      '2026-12-14T09:00:00.000Z', '2026-12-15T09:00:00.000Z', '2026-12-16T09:00:00.000Z'
    ])
  })

  it('handles minute steps across hours', () => {
    expect(utcRuns('*/20 * * * *', '2026-01-01T10:45:30Z')).toEqual([
      '2026-01-01T11:00:00.000Z', '2026-01-01T11:20:00.000Z', '2026-01-01T11:40:00.000Z'
    ])
  })

  it('applies OR semantics when both day fields are restricted', () => {
    // 13th of the month or any Friday
    expect(utcRuns('0 0 13 * 5', '2026-02-01T00:00:00Z', 4)).toEqual([
      '2026-02-06T00:00:00.000Z', '2026-02-13T00:00:00.000Z', '2026-02-20T00:00:00.000Z', '2026-02-27T00:00:00.000Z'
    ])
  })

  it('finds leap days', () => {
    expect(utcRuns('0 0 29 2 *', '2026-01-01T00:00:00Z', 2)).toEqual([
      '2028-02-29T00:00:00.000Z', '2032-02-29T00:00:00.000Z'
    ])
  })

  it('returns no runs for impossible dates', () => {
    expect(utcRuns('0 0 31 2 *', '2026-01-01T00:00:00Z')).toEqual([])
  })

  it('works in local time', () => {
    const runs = nextRuns(parseCron('30 8 * * *'), new Date(2026, 5, 1, 12, 0), { count: 2 })
    expect(runs.map(d => [d.getDate(), d.getHours(), d.getMinutes()])).toEqual([[2, 8, 30], [3, 8, 30]])
  })
})

describe('summarizeFields', () => {
  it('lists expanded values per field', () => {
    const summary = summarizeFields(parseCron('0 9 * jan,dec mon-fri'))
    expect(summary.map(f => f.values)).toEqual(['0', '9', 'every', 'Jan, Dec', 'Mon, Tue, Wed, Thu, Fri'])
  })
})
