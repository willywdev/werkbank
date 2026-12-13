export type CronFieldName = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek'

export type CronToken
  = | { kind: 'all', step: number }
    | { kind: 'range', start: number, end: number, step: number }
    | { kind: 'value', value: number }

export interface CronField {
  name: CronFieldName
  source: string
  tokens: CronToken[]
  values: Set<number>
  /** false when the field is a plain “*” */
  restricted: boolean
}

export interface CronSchedule {
  expression: string
  minute: CronField
  hour: CronField
  dayOfMonth: CronField
  month: CronField
  dayOfWeek: CronField
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const FIELDS: { name: CronFieldName, label: string, min: number, max: number, names?: string[] }[] = [
  { name: 'minute', label: 'minute', min: 0, max: 59 },
  { name: 'hour', label: 'hour', min: 0, max: 23 },
  { name: 'dayOfMonth', label: 'day of month', min: 1, max: 31 },
  { name: 'month', label: 'month', min: 1, max: 12, names: MONTH_NAMES.map(m => m.slice(0, 3).toLowerCase()) },
  // 7 is accepted as an alias for Sunday.
  { name: 'dayOfWeek', label: 'day of week', min: 0, max: 7, names: DAY_NAMES.map(d => d.slice(0, 3).toLowerCase()) }
]

export const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *'
}

function parseNumber(text: string, field: typeof FIELDS[number]): number {
  const lower = text.toLowerCase()
  if (field.names) {
    const index = field.names.indexOf(lower)
    if (index >= 0) return field.name === 'month' ? index + 1 : index
  }
  if (!/^\d+$/.test(text)) {
    throw new Error(`Invalid ${field.label} value “${text}”.`)
  }
  const value = Number(text)
  if (value < field.min || value > field.max) {
    throw new Error(`The ${field.label} must be between ${field.min} and ${field.max}, got ${value}.`)
  }
  return value
}

function parseField(source: string, field: typeof FIELDS[number]): CronField {
  if (source.split(',').some(part => /[?#]/.test(part) || /^(?:\d*L|\d+W|LW)$/i.test(part))) {
    throw new Error(`The ${field.label} uses “?”, “L”, “W” or “#”, which are Quartz extensions and not part of standard cron.`)
  }
  const tokens: CronToken[] = []
  const values = new Set<number>()
  for (const part of source.split(',')) {
    const match = /^(\*|[^/-]+(?:-[^/-]+)?)(?:\/(\d+))?$/.exec(part)
    if (!match) throw new Error(`Invalid ${field.label} part “${part}”.`)
    const [, base = '', stepText] = match
    const step = stepText === undefined ? 1 : Number(stepText)
    if (step < 1) throw new Error(`The step in the ${field.label} must be at least 1.`)
    let token: CronToken
    let start: number
    let end: number
    if (base === '*') {
      token = { kind: 'all', step }
      start = field.min
      end = field.name === 'dayOfWeek' ? 6 : field.max
    } else if (base.includes('-')) {
      const [a = '', b = ''] = base.split('-')
      start = parseNumber(a, field)
      end = parseNumber(b, field)
      if (start > end) throw new Error(`The ${field.label} range ${a}-${b} runs backwards.`)
      token = { kind: 'range', start, end, step }
    } else {
      start = parseNumber(base, field)
      // “5/15” means: from 5 to the maximum, every 15.
      end = stepText === undefined ? start : (field.name === 'dayOfWeek' ? 6 : field.max)
      token = stepText === undefined ? { kind: 'value', value: start } : { kind: 'range', start, end, step }
    }
    tokens.push(token)
    for (let v = start; v <= end; v += step) values.add(field.name === 'dayOfWeek' && v === 7 ? 0 : v)
  }
  return { name: field.name, source, tokens, values, restricted: source !== '*' && !/^\*\/1$/.test(source) }
}

export function parseCron(input: string): CronSchedule {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('Please enter a cron expression.')
  const expression = CRON_MACROS[trimmed.toLowerCase()] ?? trimmed
  if (expression.startsWith('@')) {
    throw new Error(`Unknown macro “${trimmed}”. Supported: ${Object.keys(CRON_MACROS).join(', ')}.`)
  }
  const parts = expression.split(/\s+/)
  if (parts.length === 6) {
    throw new Error('Six fields found. Standard cron has five (minute hour day month weekday); seconds are not supported.')
  }
  if (parts.length !== 5) {
    throw new Error(`A cron expression needs five fields (minute hour day month weekday), found ${parts.length}.`)
  }
  const [minute, hour, dayOfMonth, month, dayOfWeek] = parts.map((part, i) => parseField(part, FIELDS[i]!)) as [CronField, CronField, CronField, CronField, CronField]
  return { expression, minute, hour, dayOfMonth, month, dayOfWeek }
}

// ---------------------------------------------------------------- description

function joinList(items: string[], conjunction = 'and'): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${conjunction} ${items.at(-1)}`
}

function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${suffix}`
}

const pad = (n: number) => String(n).padStart(2, '0')

function describeTokens(field: CronField, format: (n: number) => string, unit: string): string {
  return joinList(field.tokens.map((token) => {
    if (token.kind === 'value') return format(token.value)
    if (token.kind === 'all') return `every ${token.step === 1 ? '' : `${ordinal(token.step)} `}${unit}`
    const range = `${format(token.start)} through ${format(token.end)}`
    return token.step === 1 ? range : `every ${ordinal(token.step)} ${unit} from ${range}`
  }))
}

const singleValue = (field: CronField) => field.tokens.length === 1 && field.tokens[0]!.kind === 'value'
const everyStep = (field: CronField) => field.tokens.length === 1 && field.tokens[0]!.kind === 'all' ? field.tokens[0]!.step : undefined
const onlyValues = (field: CronField) => field.tokens.every(t => t.kind === 'value')

function describeTime(s: CronSchedule): string {
  const { minute, hour } = s
  const minuteStep = everyStep(minute)
  const hourStep = everyStep(hour)
  if (onlyValues(minute) && onlyValues(hour) && minute.values.size * hour.values.size <= 6) {
    const times = [...hour.values].sort((a, b) => a - b).flatMap(h => [...minute.values].sort((a, b) => a - b).map(m => `${pad(h)}:${pad(m)}`))
    return `At ${joinList(times)}`
  }
  if (minuteStep === 1 && hourStep === 1) return 'Every minute'
  if (minuteStep !== undefined && hourStep === 1) return `Every ${minuteStep} minutes`
  if (minuteStep === 1) return `Every minute during hour ${describeTokens(hour, pad, 'hour')}`
  const minutes = singleValue(minute)
    ? `At minute ${[...minute.values][0]}`
    : `At minute ${describeTokens(minute, String, 'minute')}`
  if (hourStep === 1) return `${minutes} past every hour`
  if (hourStep !== undefined) return `${minutes} past every ${ordinal(hourStep)} hour`
  return `${minutes} past hour ${describeTokens(hour, pad, 'hour')}`
}

function describeDate(s: CronSchedule): string {
  const parts: string[] = []
  const dom = s.dayOfMonth.restricted ? `on day ${describeTokens(s.dayOfMonth, String, 'day')} of the month` : ''
  const dow = s.dayOfWeek.restricted ? `on ${describeTokens(s.dayOfWeek, n => DAY_NAMES[n % 7]!, 'day of the week')}` : ''
  if (dom && dow) parts.push(`${dom} or ${dow}`)
  else if (dom || dow) parts.push(dom || dow)
  if (s.month.restricted) parts.push(`in ${describeTokens(s.month, n => MONTH_NAMES[n - 1]!, 'month')}`)
  return parts.join(' ')
}

/** English description of a parsed schedule. */
export function describeCron(s: CronSchedule): string {
  const date = describeDate(s)
  return `${describeTime(s)}${date ? ` ${date}` : ''}.`
}

// ---------------------------------------------------------------- next runs

interface DateParts { y: number, mo: number, d: number, h: number, mi: number, dow: number }

function partsOf(date: Date, utc: boolean): DateParts {
  return utc
    ? { y: date.getUTCFullYear(), mo: date.getUTCMonth(), d: date.getUTCDate(), h: date.getUTCHours(), mi: date.getUTCMinutes(), dow: date.getUTCDay() }
    : { y: date.getFullYear(), mo: date.getMonth(), d: date.getDate(), h: date.getHours(), mi: date.getMinutes(), dow: date.getDay() }
}

function makeDate(utc: boolean, y: number, mo: number, d: number, h: number, mi: number): Date {
  return utc ? new Date(Date.UTC(y, mo, d, h, mi)) : new Date(y, mo, d, h, mi)
}

/** Vixie cron: if both day fields are restricted, either one may match. */
function dayMatches(s: CronSchedule, day: number, weekday: number): boolean {
  const domOk = s.dayOfMonth.values.has(day)
  const dowOk = s.dayOfWeek.values.has(weekday)
  if (s.dayOfMonth.restricted && s.dayOfWeek.restricted) return domOk || dowOk
  return domOk && dowOk
}

export interface NextRunsOptions {
  count?: number
  utc?: boolean
  /** Stop searching after this many years without finding enough runs. */
  horizonYears?: number
}

/** Next run times strictly after `from`. Impossible schedules (e.g. 31 February) return fewer runs. */
export function nextRuns(s: CronSchedule, from: Date, options: NextRunsOptions = {}): Date[] {
  const { count = 10, utc = false, horizonYears = 8 } = options
  const runs: Date[] = []
  const start = partsOf(from, utc)
  let t = makeDate(utc, start.y, start.mo, start.d, start.h, start.mi + 1)
  const limit = makeDate(utc, start.y + horizonYears, start.mo, start.d, start.h, start.mi).getTime()
  while (runs.length < count && t.getTime() <= limit) {
    const p = partsOf(t, utc)
    let next: Date
    if (!s.month.values.has(p.mo + 1)) {
      next = makeDate(utc, p.y, p.mo + 1, 1, 0, 0)
    } else if (!dayMatches(s, p.d, p.dow)) {
      next = makeDate(utc, p.y, p.mo, p.d + 1, 0, 0)
    } else if (!s.hour.values.has(p.h)) {
      next = makeDate(utc, p.y, p.mo, p.d, p.h + 1, 0)
    } else if (!s.minute.values.has(p.mi)) {
      next = makeDate(utc, p.y, p.mo, p.d, p.h, p.mi + 1)
    } else {
      runs.push(t)
      next = makeDate(utc, p.y, p.mo, p.d, p.h, p.mi + 1)
    }
    // Guard against daylight saving transitions mapping back to the same instant.
    t = next.getTime() > t.getTime() ? next : new Date(t.getTime() + 60_000)
  }
  return runs
}

export interface FieldSummary {
  label: string
  source: string
  values: string
}

/** Expanded values per field, for display. */
export function summarizeFields(s: CronSchedule): FieldSummary[] {
  const list = (field: CronField, format: (n: number) => string = String) =>
    field.restricted ? [...field.values].sort((a, b) => a - b).map(format).join(', ') : 'every'
  return [
    { label: 'Minute', source: s.minute.source, values: list(s.minute) },
    { label: 'Hour', source: s.hour.source, values: list(s.hour) },
    { label: 'Day of month', source: s.dayOfMonth.source, values: list(s.dayOfMonth) },
    { label: 'Month', source: s.month.source, values: list(s.month, n => MONTH_NAMES[n - 1]!.slice(0, 3)) },
    { label: 'Day of week', source: s.dayOfWeek.source, values: list(s.dayOfWeek, n => DAY_NAMES[n]!.slice(0, 3)) }
  ]
}
