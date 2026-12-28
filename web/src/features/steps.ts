import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { StepDay, StepDiary } from '../api/generated'
import { getStepsOptions } from '../api/generated/@tanstack/react-query.gen'
import { addDays, daysBetween, toDay, weekdays, weekStart } from '../lib/dates'
import { formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'
import type { Tip } from './Improve'

/** Your own, or those of the friend on screen. */
export const useSteps = () => useQuery(getStepsOptions({ query: { person: usePerson() } }))

/** Call it after steps or the goal changed. */
export function useStepsChanged() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: getStepsOptions().queryKey })
}

/** Today counts once the goal is reached. Until then nobody can tell. */
export const isOver = (day: StepDay, today = toDay(new Date())) => day.date < today || day.reached === true

/** What to call a day next to its number. */
export function verdictOf(day: StepDay) {
  if (day.reached == null) return 'No goal'
  return day.reached ? 'Reached' : isOver(day) ? 'Missed' : 'Not yet'
}

export function countReached(days: StepDay[]) {
  const judged = days.filter((day) => day.reached != null && isOver(day))
  return { reached: judged.filter((day) => day.reached).length, of: judged.length }
}

/** Days in a row up to now. A day that wasn't filled in ends it, as nobody can tell. */
export function streakOf(days: StepDay[], today = toDay(new Date())) {
  const reached = new Set(days.filter((day) => day.reached).map(({ date }) => date))
  // Today and yesterday can still be filled in
  let day = [today, addDays(today, -1), addDays(today, -2)].find((each) => reached.has(each))
  if (!day || days.some(({ date, reached: got }) => date > day! && date < today && got === false)) return 0
  let count = 0
  for (; reached.has(day); day = addDays(day, -1)) count++
  return count
}

/** Mondays from the first week on, each with the days that were filled in. */
export function byWeek(days: StepDay[], weeks: number) {
  const last = days.at(-1)
  if (!last) return []
  const inWeek = Map.groupBy(days, ({ date }) => weekStart(date))
  const [first, end] = [weekStart(days[0]!.date), weekStart(last.date)]
  const count = Math.min(weeks, daysBetween(first, end) / 7 + 1)
  return Array.from({ length: count }, (_, index) => {
    const start = addDays(end, -7 * (count - 1 - index))
    return { start, days: inWeek.get(start) ?? [] }
  })
}

/** Without today, unless the goal is reached: half a day would pull it down. */
export const averageOf = (days: StepDay[]) => mean(days.filter((day) => isOver(day)).map(({ steps }) => steps))

const WEEKDAY_DAYS = 56
/** Once or twice says little about a weekday. */
const WEEKDAY_TIMES = 3

export function byWeekday(days: StepDay[], today = toDay(new Date())) {
  const lately = days.filter(({ date }) => date < today && daysBetween(date, today) <= WEEKDAY_DAYS)
  return weekdays.map(({ label }, index) => {
    const own = lately.filter(({ date }) => daysBetween(weekStart(date), date) === index)
    return { label, times: own.length, average: averageOf(own), enough: own.length >= WEEKDAY_TIMES }
  })
}

/** The weekday with the fewest steps, once every one that counts has a few. */
export const lowestWeekday = (days: StepDay[], today?: string) =>
  byWeekday(days, today)
    .filter(({ enough }) => enough)
    .toSorted((a, b) => a.average - b.average)[0]

/** A usual walking pace, see docs/research.md. */
const STEPS_A_MINUTE = 100
const walk = (steps: number) => `about ${Math.max(5, Math.round(steps / STEPS_A_MINUTE / 5) * 5)} minutes of walking`

const GOAL_DAYS = 14
const ENOUGH_DAYS = 10
/** Past this most of the health benefit is there, so the app doesn't ask for more. */
export const MOST_BENEFIT = 7000
const ROUND = 500

/** What to do about steps, from the days themselves. The limits are explained in docs/research.md. */
export function stepTips({ days, goal }: StepDiary, today = toDay(new Date())): Tip[] {
  if (!goal) return []
  const now = days.find(({ date }) => date === today)
  const tips: Tip[] = []
  if (now && now.steps < goal) {
    const left = goal - now.steps
    tips.push({ key: 'today', title: 'Today', todo: `${formatWhole(left)} to go`, why: `That is ${walk(left)}.` })
  }
  const over = days.filter(({ date }) => date < today)
  const lately = over.slice(-GOAL_DAYS)
  if (lately.length < ENOUGH_DAYS) {
    const why = `With ${ENOUGH_DAYS} days filled in you see whether the goal fits you, and later which weekdays fall short.`
    return [...tips, { key: 'fill', title: 'Fill in every day', why }]
  }
  const reached = lately.filter(({ steps }) => steps >= goal).length
  const share = reached / lately.length
  const often = `You got to ${formatWhole(goal)} on ${reached} of the last ${lately.length} days you filled in`
  // What someone gets to on about two days in five
  const within = lately.map(({ steps }) => steps).toSorted((a, b) => a - b)[Math.floor(lately.length * 0.6)]!
  const lower = Math.floor(within / ROUND) * ROUND
  if (share < 0.25 && lower >= ROUND && lower < goal) {
    const times = lately.filter(({ steps }) => steps >= lower).length
    const why = `${often}. You walked ${formatWhole(lower)} or more on ${times} of them, so start there and raise it later.`
    return [...tips, { key: 'goal', title: 'Lower your goal for now', todo: `${formatWhole(lower)} a day`, why }]
  }
  if (share >= 0.85 && goal < MOST_BENEFIT) {
    const higher = Math.min(MOST_BENEFIT, Math.max(goal + ROUND, lower))
    const why = `${often}. In studies, most of the health benefit is there at about ${formatWhole(MOST_BENEFIT)}.`
    tips.push({ key: 'goal', title: 'Raise your goal', todo: `${formatWhole(higher)} a day`, why })
  }
  const lowest = lowestWeekday(over, today)
  if (lowest && lowest.average < goal) {
    const short = Math.round((goal - lowest.average) / 100) * 100
    if (short > 0) {
      const why = `You average ${formatWhole(lowest.average)} on ${lowest.label}s, your lowest day. The rest is ${walk(short)}.`
      tips.push({ key: 'weekday', title: `${lowest.label}s`, todo: `+${formatWhole(short)} steps`, why })
    }
  }
  return tips.length > 0 ? tips : [{ key: 'fine', title: 'Keep this up', why: `${often}.` }]
}
