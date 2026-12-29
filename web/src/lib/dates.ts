import type { Weekday } from '../api/generated'

/** Days travel as "2026-12-21". Parsed by the standard they would be midnight UTC, which is another day in half the world. */
export function parseDay(day: string) {
  const [year = 0, month = 1, date = 1] = day.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function toDay(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** For fields that take a day. Without an earliest one, browsers accept a year typed as "26" as the year 26. */
export const EARLIEST_DAY = '1900-01-01'

export function addDays(day: string, days: number) {
  const date = parseDay(day)
  date.setDate(date.getDate() + days)
  return toDay(date)
}

/** Rounded, as a day in spring is an hour shorter. */
export const daysBetween = (from: string, to: string) =>
  Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / (24 * 60 * 60_000))

/** The Monday of the week a day is in. */
export function weekStart(day: string) {
  const weekday = (parseDay(day).getDay() + 6) % 7
  return addDays(day, -weekday)
}

export const weekdays = [
  { value: 'MONDAY', label: 'Monday' },
  { value: 'TUESDAY', label: 'Tuesday' },
  { value: 'WEDNESDAY', label: 'Wednesday' },
  { value: 'THURSDAY', label: 'Thursday' },
  { value: 'FRIDAY', label: 'Friday' },
  { value: 'SATURDAY', label: 'Saturday' },
  { value: 'SUNDAY', label: 'Sunday' },
] as const satisfies { value: Weekday; label: string }[]

/** The first one after a day, so a week later when it is that weekday itself. */
export function nextWeekday(day: string, weekday: Weekday) {
  const monday = weekStart(day)
  const inThatWeek = addDays(monday, weekdays.findIndex(({ value }) => value === weekday))
  return inThatWeek > day ? inThatWeek : addDays(inThatWeek, 7)
}

export const addMonths = (day: string, months: number) => {
  const date = parseDay(day)
  return toDay(new Date(date.getFullYear(), date.getMonth() + months, 1))
}

export function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(parseDay(value)) === value
}

const dayAndMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const withYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const withWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const dayAndTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
const monthOnly = new Intl.DateTimeFormat('en-GB', { month: 'short' })
const monthAndYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' })

const weekdayOnly = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const wholeMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

export const formatWeekdayName = (day: string) => weekdayOnly.format(parseDay(day))
export const formatMonth = (day: string) => wholeMonth.format(parseDay(day))
export const formatShortDay = (day: string) => dayAndMonth.format(parseDay(day))
export const formatDay = (day: string) => withYear.format(parseDay(day))
export const formatWeekday = (day: string) => withWeekday.format(parseDay(day))
export const formatMoment = (moment: string) => dayAndTime.format(new Date(moment))

export function formatWeek(start: string, end: string) {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return `${sameMonth ? parseDay(start).getDate() : formatShortDay(start)}–${formatDay(end)}`
}

export const ranges = [
  { value: '3m', label: '3 months', months: 3 },
  { value: '6m', label: '6 months', months: 6 },
  { value: '1y', label: '1 year', months: 12 },
  { value: 'all', label: 'All', months: null },
] as const
export type Range = (typeof ranges)[number]['value']
export const isRange = (value: unknown): value is Range => ranges.some((range) => range.value === value)

/** Keeps what falls within the range, counted back from the last entry rather than from today. */
export function withinRange<T>(entries: T[], dayOf: (entry: T) => string, range: Range) {
  const months = ranges.find((option) => option.value === range)?.months
  const last = entries.at(-1)
  if (!months || !last) return entries
  const until = parseDay(dayOf(last))
  // Three months before 31 May is 28 February. JavaScript would make that 31 February, and then 3 March.
  const from = new Date(until.getFullYear(), until.getMonth() - months, 1)
  from.setDate(Math.min(until.getDate(), new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate()))
  return entries.filter((entry) => parseDay(dayOf(entry)) >= from)
}

/** Firsts of the month, thinned out until they fit on an axis. */
export function monthTicks(from: number, to: number, most = 7) {
  const ticks: number[] = []
  const month = new Date(from)
  month.setHours(0, 0, 0, 0)
  month.setDate(1)
  while (month.getTime() <= to) {
    if (month.getTime() >= from) ticks.push(month.getTime())
    month.setMonth(month.getMonth() + 1)
  }
  const step = Math.ceil(ticks.length / most)
  return ticks.filter((_, index) => index % step === 0)
}

export function formatMonthTick(time: number) {
  const date = new Date(time)
  return date.getMonth() === 0 ? monthAndYear.format(date) : monthOnly.format(date)
}
export const formatTime = (time: number) => withYear.format(new Date(time))

/** Quarters, halves and wholes of a year, for charts with a column per week. */
export const weekCounts = [
  { value: '13', label: '3 months' },
  { value: '26', label: '6 months' },
  { value: '52', label: 'A year' },
] as const
export type WeekCount = (typeof weekCounts)[number]['value']
export const isWeekCount = (value: unknown): value is WeekCount => weekCounts.some((count) => count.value === value)
