export const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This week' },
  { value: 'last_week', label: 'Last week' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'this_quarter', label: 'This quarter' },
  { value: 'last_quarter', label: 'Last quarter' },
  { value: 'this_year', label: 'This year' },
  { value: 'last_year', label: 'Last year' },
  { value: 'last_7', label: 'Last 7 days' },
  { value: 'last_30', label: 'Last 30 days' },
  { value: 'last_90', label: 'Last 90 days' },
  { value: 'custom', label: 'Custom range' },
] as const

export type PeriodValue = (typeof PERIODS)[number]['value']

export const COMPARISONS = [
  { value: 'previous', label: 'Previous period' },
  { value: 'last_year', label: 'Same period last year' },
  { value: 'none', label: 'No comparison' },
] as const

export type ComparisonValue = (typeof COMPARISONS)[number]['value']

export const STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

export type StatusValue = (typeof STATUS_OPTIONS)[number]['value']

export type DashboardFilters = {
  period: PeriodValue
  from: string
  to: string
  compare: ComparisonValue
  status: StatusValue
  customer: number | null
  supplier: number | null
  product: number | null
  category: number | null
  brand: string
  method: string
  salesperson: string
}

export type DateRange = { from: string; to: string }

type SearchParams = Record<string, string | string[] | undefined>

const DAY_MS = 86_400_000
const MAX_SPAN_DAYS = 366 * 5
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

function positiveInt(value: string) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function toDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`)
}

function toIso(date: Date) {
  return date.toISOString().slice(0, 10)
}

function isRealDate(value: string) {
  return DATE_PATTERN.test(value) && toIso(toDate(value)) === value
}

export function addDays(iso: string, days: number) {
  return toIso(new Date(toDate(iso).getTime() + days * DAY_MS))
}

function addMonths(iso: string, months: number) {
  const date = toDate(iso)
  return toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)))
}

function shiftYear(iso: string, years: number) {
  const date = toDate(iso)
  const target = new Date(Date.UTC(date.getUTCFullYear() + years, date.getUTCMonth(), 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay))
  return toIso(target)
}

export function spanDays(range: DateRange) {
  return Math.round((toDate(range.to).getTime() - toDate(range.from).getTime()) / DAY_MS) + 1
}

// The business operates in Bangladesh time (UTC+6), so "today" follows that clock.
export function businessToday(now = new Date()) {
  return toIso(new Date(now.getTime() + 6 * 3_600_000))
}

export function parseFilters(params: SearchParams): DashboardFilters {
  const periodValue = first(params.period)
  const period = PERIODS.some((option) => option.value === periodValue)
    ? (periodValue as PeriodValue)
    : 'this_month'
  const compareValue = first(params.compare)
  const compare = COMPARISONS.some((option) => option.value === compareValue)
    ? (compareValue as ComparisonValue)
    : 'previous'
  const status = first(params.status) === 'cancelled' ? 'cancelled' : 'completed'

  return {
    period,
    from: first(params.from),
    to: first(params.to),
    compare,
    status,
    customer: positiveInt(first(params.customer)),
    supplier: positiveInt(first(params.supplier)),
    product: positiveInt(first(params.product)),
    category: positiveInt(first(params.category)),
    brand: first(params.brand).slice(0, 100),
    method: first(params.method).slice(0, 40),
    salesperson: first(params.salesperson).slice(0, 100),
  }
}

export type RangeResult = { ok: true; range: DateRange; label: string } | { ok: false; error: string }

export function resolveRange(filters: DashboardFilters, today: string): RangeResult {
  const label = PERIODS.find((option) => option.value === filters.period)?.label ?? ''
  const date = toDate(today)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const weekday = (date.getUTCDay() + 6) % 7
  const monday = addDays(today, -weekday)
  const quarterStart = month - (month % 3)
  const quarterFirst = toIso(new Date(Date.UTC(year, quarterStart, 1)))
  const monthFirst = toIso(new Date(Date.UTC(year, month, 1)))

  switch (filters.period) {
    case 'today':
      return { ok: true, range: { from: today, to: today }, label }
    case 'yesterday': {
      const day = addDays(today, -1)
      return { ok: true, range: { from: day, to: day }, label }
    }
    case 'this_week':
      return { ok: true, range: { from: monday, to: today }, label }
    case 'last_week':
      return { ok: true, range: { from: addDays(monday, -7), to: addDays(monday, -1) }, label }
    case 'this_month':
      return { ok: true, range: { from: monthFirst, to: today }, label }
    case 'last_month':
      return { ok: true, range: { from: addMonths(monthFirst, -1), to: addDays(monthFirst, -1) }, label }
    case 'this_quarter':
      return { ok: true, range: { from: quarterFirst, to: today }, label }
    case 'last_quarter':
      return { ok: true, range: { from: addMonths(quarterFirst, -3), to: addDays(quarterFirst, -1) }, label }
    case 'this_year':
      return { ok: true, range: { from: `${year}-01-01`, to: today }, label }
    case 'last_year':
      return { ok: true, range: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` }, label }
    case 'last_7':
      return { ok: true, range: { from: addDays(today, -6), to: today }, label }
    case 'last_30':
      return { ok: true, range: { from: addDays(today, -29), to: today }, label }
    case 'last_90':
      return { ok: true, range: { from: addDays(today, -89), to: today }, label }
    case 'custom': {
      if (!isRealDate(filters.from) || !isRealDate(filters.to)) {
        return { ok: false, error: 'Choose a valid start and end date for the custom range.' }
      }
      const [from, to] = filters.from <= filters.to ? [filters.from, filters.to] : [filters.to, filters.from]
      if (spanDays({ from, to }) > MAX_SPAN_DAYS) {
        return { ok: false, error: 'The custom range can be at most 5 years.' }
      }
      return { ok: true, range: { from, to }, label: `${from} to ${to}` }
    }
  }
}

export function comparisonRange(filters: DashboardFilters, range: DateRange): DateRange | null {
  if (filters.compare === 'none') return null
  if (filters.compare === 'last_year') {
    return { from: shiftYear(range.from, -1), to: shiftYear(range.to, -1) }
  }
  const length = spanDays(range)
  return { from: addDays(range.from, -length), to: addDays(range.from, -1) }
}

export function describeRange(range: DateRange) {
  return range.from === range.to ? range.from : `${range.from} to ${range.to}`
}
