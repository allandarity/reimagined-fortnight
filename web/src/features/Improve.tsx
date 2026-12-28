import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Lightbulb } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { LiftStatus, MuscleGroup, MuscleHistoryRow, SetTarget, TargetReason, Trend, WeekPlan } from '../api/generated'
import { getMuscleHistoryOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Listed } from '../components/ui/Listed'
import { formatDay } from '../lib/dates'
import { explainTarget, formatDecimal, formatSetChange, formatTarget, muscleName, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { sum } from '../lib/stats'
import { LiftLink } from './LiftLink'

export interface Tip {
  key: string
  /** What it is about, or what to do when that says it all. */
  title: ReactNode
  /** What to do, in a few words. */
  todo?: ReactNode
  /** The numbers behind it. */
  why: ReactNode
}

const SHOWN = 4

/** The question every page answers. */
export function Improve({ tips, title = 'What to improve', actions }: { tips: Tip[]; title?: string; actions?: ReactNode }) {
  const [all, setAll] = useState(false)
  // The button takes as much room as the one tip it would hide
  const shown = all || tips.length === SHOWN + 1 ? tips : tips.slice(0, SHOWN)
  return (
    <section className="@container flex min-w-0 flex-col gap-1 rounded-xl bg-card p-4 sm:px-5">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Lightbulb aria-hidden className="size-5 text-gold" />
          {title}
        </h2>
        {actions}
      </header>
      {tips.length === 0 ? (
        <p className="text-sm text-muted">Nothing stands out. Keep adding a rep or a little weight each time.</p>
      ) : (
        <ul aria-label={title} className="flex flex-col">
          {shown.map((tip) => (
            <li
              key={tip.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-line py-2 text-sm first:border-0 @3xl:grid-cols-[minmax(0,16rem)_10rem_minmax(0,1fr)]"
            >
              <span className={`font-semibold ${tip.todo ? '' : 'col-span-2'}`}>{tip.title}</span>
              {tip.todo && <strong className="font-semibold tabular-nums">{tip.todo}</strong>}
              <span className="col-span-2 text-muted @3xl:col-span-1">{tip.why}</span>
            </li>
          ))}
        </ul>
      )}
      {shown.length < tips.length && (
        <Button className="self-start" onClick={() => setAll(true)}>
          Show all {tips.length}
        </Button>
      )}
    </section>
  )
}

// What tips are made of. All pages share these requests

/** The lifts of the last six weeks. */
export const useLifts = () => useQuery(listLiftsOptions({ query: { person: usePerson() } }))
/** The sets of every muscle, for pages that aren't about muscles. */
export const useMuscles = () => useQuery(getMuscleHistoryOptions({ query: { person: usePerson(), weeks: 13 } }))

/** What needs a push goes first. */
const trends: Trend[] = ['SLIPPING', 'HOLDING', 'CLIMBING', 'NEW']
/** The targets that ask for more than the usual rep, the ones that change most first. */
const reasons: TargetReason[] = ['STUCK', 'TOO_HEAVY', 'TOP_OF_RANGE', 'FELT_EASY', 'REP_LEFT']

/** A tip is a target worth pointing out, so the two never say something different. */
export const liftTips = (lifts: LiftStatus[]): Tip[] =>
  lifts
    .flatMap(({ exercise, trend, nextTarget }) =>
      nextTarget && reasons.includes(nextTarget.reason) ? [{ exercise, trend, nextTarget }] : [],
    )
    .sort(
      (a, b) =>
        trends.indexOf(a.trend) - trends.indexOf(b.trend) ||
        reasons.indexOf(a.nextTarget.reason) - reasons.indexOf(b.nextTarget.reason),
    )
    .map(({ exercise, nextTarget }) => ({
      key: exercise.id,
      title: <LiftLink exercise={exercise} />,
      todo: formatTarget(nextTarget),
      why: explainTarget(nextTarget),
    }))

/** Half a set short is close enough. */
export const isShort = (row: MuscleHistoryRow, target: SetTarget) => row.hasTarget && row.recentSets <= target.min - 1
export const isPlenty = (row: MuscleHistoryRow, target: SetTarget) => row.hasTarget && row.recentSets > target.max

/** @param plan next week, which already has some of it worked in */
export function muscleTips(rows: MuscleHistoryRow[], target: SetTarget, plan?: WeekPlan): Tip[] {
  const isPlanned = (row: MuscleHistoryRow) => plannedSets(row.muscle, plan) != null
  const short = rows
    .filter((row) => isShort(row, target))
    .sort((a, b) => Number(isPlanned(b)) - Number(isPlanned(a)) || a.recentSets - b.recentSets)
  return [
    ...short.map((row) => ({ key: row.muscle, title: muscleName(row.muscle), ...moreSets(row, target, plan) })),
    ...rows
      .filter((row) => isPlenty(row, target))
      .map((row) => ({
        key: row.muscle,
        title: muscleName(row.muscle),
        todo: 'Fewer sets',
        why: `${formatDecimal(row.recentSets)} sets a week. Past ${target.max} each extra set adds little, so spend some elsewhere.`,
      })),
  ]
}

function moreSets(row: MuscleHistoryRow, { min }: SetTarget, plan?: WeekPlan): Omit<Tip, 'key' | 'title'> {
  const { muscle, recentSets, exercises, lastExercise, lastTrained } = row
  if (recentSets === 0) {
    return {
      todo: 'Add an exercise',
      why: (
        <>
          No sets in the last four weeks.
          {lastExercise && lastTrained && (
            <>
              {' '}
              The last ones were <LiftLink exercise={lastExercise} className="underline" />, on {formatDay(lastTrained)}.
            </>
          )}
        </>
      ),
    }
  }
  const now = `${formatDecimal(recentSets)} sets a week`
  const known = `${now}, and muscles grow better from ${min}.`
  const planned = plannedSets(muscle, plan)
  if (planned) {
    return {
      todo: planned.todo,
      why: (
        <>
          {known} {planned.how}
        </>
      ),
    }
  }
  const inPlan = plan?.muscles.find((each) => each.muscle === muscle)
  if (inPlan && inPlan.sets >= min) {
    const sets = formatDecimal(inPlan.sets)
    return { todo: `Do all ${sets} sets`, why: `${known} Your routines have ${sets}.` }
  }
  const main = exercises.find(({ exercise }) => exercise.primaryMuscle === muscle)
  if (!main) {
    return { todo: 'Add an exercise', why: `${now}, all from exercises for other muscles. They grow better from ${min}.` }
  }
  return {
    todo: '+1 set a week',
    why: (
      <>
        {known} Add one to <LiftLink exercise={main.exercise} className="underline" />.
      </>
    ),
  }
}

/** What next week's plan changes for a muscle, or null when it stays as it is. */
export function plannedSets(muscle: MuscleGroup, plan?: WeekPlan) {
  const changed = (plan?.workouts ?? []).flatMap(({ routine, exercises }) =>
    exercises
      .filter(({ exercise, sets, usualSets }) => exercise.primaryMuscle === muscle && sets !== usualSets)
      .map((planned) => ({ ...planned, routine })),
  )
  if (changed.length === 0) return null
  const change = sum(changed.map(({ sets, usualSets }) => sets - usualSets))
  // A routine that comes back within the week is the same both times
  const once = new Map(changed.map((each) => [`${each.routine.id} ${each.exercise.id}`, each]))
  return {
    todo: `${formatSetChange(change)} ${Math.abs(change) === 1 ? 'set' : 'sets'} a week`,
    how: (
      <>
        Do{' '}
        <Listed
          items={[...once.values()].map(({ exercise, routine, sets, usualSets }) => (
            <>
              {plural(sets, 'set')} of <LiftLink exercise={exercise} className="underline" /> in {routine.name} instead of{' '}
              {usualSets}
            </>
          ))}
        />
        .
      </>
    ),
  }
}

export const NextWeekLink = () => (
  <Link to="/routines" search={{ view: 'next-week' }} className="text-sm font-medium hover:underline">
    See next week's plan
  </Link>
)
