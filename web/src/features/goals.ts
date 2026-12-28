import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Goal } from '../api/generated'
import { getGoalsOptions } from '../api/generated/@tanstack/react-query.gen'
import type { ChartGoal } from '../components/charts/goalMarks'
import { daysBetween, formatDay, parseDay, toDay } from '../lib/dates'
import { formatEstimate, formatWeight, plural } from '../lib/format'
import { usePerson } from '../lib/person'

export const periods = [
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
  { value: '12', label: '12 months' },
] as const
export type Period = (typeof periods)[number]['value']

/** Your own, or nothing while you look at a friend: only you can see your goals. */
export function useGoals() {
  const person = usePerson()
  return useQuery({ ...getGoalsOptions(), enabled: !person })
}

/** What a goal is about: the id of an exercise, or this for body weight. */
export const BODY_WEIGHT = 'body-weight'
export const subjectOf = (goal: Goal) => goal.exercise?.id ?? BODY_WEIGHT

/** The goals for one exercise or for body weight, the one that is due first in front. */
export function useGoalsFor(subject: string) {
  const person = usePerson()
  const goals = useGoals().data
  return person ? [] : (goals ?? []).filter((goal) => subjectOf(goal) === subject).toSorted((a, b) => a.dueOn.localeCompare(b.dueOn))
}

export function useGoalsChanged() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: getGoalsOptions().queryKey })
}

export const formatGoal = ({ weightKg, reps }: Pick<Goal, 'weightKg' | 'reps'>) =>
  reps ? `${formatWeight(weightKg)}\u00a0×\u00a0${reps}` : formatWeight(weightKg)

const clamp = (share: number) => Math.min(1, Math.max(0, share))

/** A lift only goes up. When it was past the goal on the first day and slipped since, the way there starts at the goal itself. */
const startOf = ({ exercise, startKg, targetKg }: Goal) => (startKg != null && exercise ? Math.min(startKg, targetKg) : startKg)

/** How much of the way is done, from 0 to 1. */
export function doneShare(goal: Goal) {
  const { currentKg, targetKg, reachedOn } = goal
  const start = startOf(goal)
  if (reachedOn) return 1
  if (start == null || currentKg == null) return 0
  return targetKg === start ? Number(currentKg >= targetKg) : clamp((currentKg - start) / (targetKg - start))
}

/** How much of the time has passed, from 0 to 1. Done and time at the same share is right on the way. */
export const timeShare = ({ startsOn, dueOn }: Goal, day = toDay(new Date())) =>
  clamp(daysBetween(startsOn, day) / daysBetween(startsOn, dueOn))

/** A lift can be there by the estimate before anyone put that weight on the bar. */
export const isReady = (goal: Goal) => !!goal.exercise && !goal.reachedOn && goal.currentKg != null && goal.currentKg >= goal.targetKg

/**
 * From the scale of the chart back to the weight on the bar for the reps of the goal, which is what people set and know. It is the same
 * for body weight.
 */
const onGoalScale = (goal: Goal, kg: number) => (kg * goal.weightKg) / goal.targetKg

/** Where someone is or was, said like the goal: "133.3 kg × 6". Null without anything to go by. */
export const formatAt = (goal: Goal, kg?: number | null) =>
  kg == null ? null : `${formatEstimate(onGoalScale(goal, kg))}${goal.reps ? ` × ${goal.reps}` : ''}`

/** Where someone would be today on a straight line from the first day to the last. */
const evenPace = (goal: Goal, start: number) => start + (goal.targetKg - start) * timeShare(goal)

/** As exact as it is shown, so the difference between two numbers on screen is what people get when they subtract them. */
const tenth = (kg: number) => Math.round(kg * 10) / 10
const shown = (goal: Goal, kg: number) => tenth(onGoalScale(goal, kg))

/** This close to an even pace counts as on it. Less for a small goal, or half of the time could pass before anyone is behind. */
const MARGIN_KG = 1
const MARGIN_SHARE = 1 / 4

/**
 * Kilos to go, how far ahead of an even pace someone is, or behind it when that is negative, and how much of that is too little to
 * matter.
 */
function distance(goal: Goal) {
  const { currentKg, targetKg } = goal
  const start = startOf(goal)
  if (start == null || currentKg == null) return null
  const direction = targetKg < start ? -1 : 1
  return {
    toGo: onGoalScale(goal, targetKg - currentKg) * direction,
    ahead: tenth(shown(goal, currentKg) - shown(goal, evenPace(goal, start))) * direction,
    margin: tenth(Math.min(MARGIN_KG, Math.abs(onGoalScale(goal, targetKg - start)) * MARGIN_SHARE)),
  }
}

export function isBehind(goal: Goal) {
  const far = distance(goal)
  return !goal.reachedOn && !isReady(goal) && far != null && far.ahead < -far.margin
}

const DAYS_SHOWN = 60
const DAYS_A_MONTH = 30.4

/** How it is going, in two short pieces. */
export function describeGoal(goal: Goal): { left: string; pace: string } {
  const today = toDay(new Date())
  if (goal.reachedOn) return { left: `Reached on ${formatDay(goal.reachedOn)}`, pace: '' }
  const days = daysBetween(today, goal.dueOn)
  const by =
    days < 0
      ? `was due ${formatDay(goal.dueOn)}`
      : `${days < DAYS_SHOWN ? plural(days, 'day') : plural(Math.round(days / DAYS_A_MONTH), 'month')} left`
  const far = distance(goal)
  if (!far) return { left: goal.exercise ? 'No sets of 12 reps or fewer yet' : 'No weigh-ins yet', pace: by }
  if (isReady(goal)) return { left: 'Your numbers say you can', pace: by }
  const left = `${formatEstimate(Math.max(far.toGo, 0))} to go, ${by}`
  // On the first day everyone is right on it, which says nothing
  if (goal.dueOn < today || goal.startsOn >= today) return { left, pace: '' }
  if (far.ahead === 0) return { left, pace: 'right on pace' }
  if (Math.abs(far.ahead) <= far.margin) return { left, pace: `on pace, give or take ${formatEstimate(far.margin)}` }
  return { left, pace: `${formatEstimate(Math.abs(far.ahead))} ${far.ahead > 0 ? 'ahead of' : 'behind'} pace` }
}

/** What the pace is based on. Null when there is none to speak of. */
export function describePace(goal: Goal) {
  const start = startOf(goal)
  if (goal.reachedOn || start == null || goal.currentKg == null) return null
  if (goal.startsOn >= toDay(new Date())) return 'Starts today, so there is no pace to go by yet.'
  const now = `Now ${formatAt(goal, goal.currentKg)}.`
  if (isReady(goal)) return `${now} It counts once you have lifted ${formatGoal(goal)}.`
  const { pace } = describeGoal(goal)
  return pace ? `${now} An even pace would be ${formatAt(goal, evenPace(goal, start))} today, so you are ${pace}.` : now
}

const time = (day: string) => parseDay(day).getTime()

const markAt = (goal: Goal, target: number): ChartGoal => ({
  from: time(goal.startsOn),
  due: time(goal.reachedOn ?? goal.dueOn),
  target,
  // The line is at the weight already, and more words would be on top of the numbers around it
  label: goal.reachedOn ? 'Reached' : `${formatGoal(goal)} by ${formatDay(goal.dueOn)}`,
  reached: !!goal.reachedOn,
  below: !goal.exercise && goal.startKg != null && goal.targetKg < goal.startKg,
})

/** The one to work on now: due first and not reached yet. */
export const nextOf = (goals: Goal[]) => goals.find((goal) => !goal.reachedOn)

/** For a chart of estimated 1RM or body weight, where the goal and the line are on one scale. Pace is measured on that scale too. */
export const onTrend = (goals: Goal[]) =>
  goals.map((goal) => ({ ...markAt(goal, goal.targetKg), start: goal === nextOf(goals) ? startOf(goal) : null }))

/** For a chart of the weight on the bar, whatever the reps. */
export const onTheBar = (goals: Goal[]) => goals.map((goal) => markAt(goal, goal.weightKg))
