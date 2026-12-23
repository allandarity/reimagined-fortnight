import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Lightbulb } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import type { LiftAction, LiftStatus, MuscleHistoryRow, SetTarget } from '../api/generated'
import { getMuscleHistoryOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { Card } from '../components/ui/Card'
import { formatDecimal, muscleName } from '../lib/format'
import { usePerson } from '../lib/person'
import { LiftLink } from './LiftLink'

export interface Tip {
  key: string
  /** What to do. */
  title: ReactNode
  /** What makes us say so. */
  why: ReactNode
}

/** The question every page answers. It looks the same everywhere, so it is easy to find. */
export function Improve({ tips, title = 'What to improve', actions }: { tips: Tip[]; title?: string; actions?: ReactNode }) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Lightbulb aria-hidden className="size-5 text-gold" />
          {title}
        </span>
      }
      actions={actions}
    >
      {tips.length === 0 ? (
        <p className="text-sm text-muted">Nothing stands out. Keep adding a rep or a little weight each time.</p>
      ) : (
        <ul aria-label={title} className="grid grid-cols-1 gap-x-8 gap-y-4 text-sm md:grid-cols-2">
          {tips.map((tip) => (
            <li key={tip.key} className="flex flex-col gap-0.5">
              <span className="font-semibold">{tip.title}</span>
              <span className="text-muted">{tip.why}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Lifts and muscles come from the server together with what to do about them. All pages share one request for each. */
export function useImprovements() {
  const person = usePerson()
  const lifts = useQuery(listLiftsOptions({ query: { person } }))
  const muscles = useQuery(getMuscleHistoryOptions({ query: { person, weeks: 13 } }))
  return { lifts: lifts.data, muscles: muscles.data, ready: lifts.isSuccess && muscles.isSuccess }
}

interface Advice {
  title: string
  short: (lift: LiftStatus) => string
  why: (one: boolean) => string
}

const actions: Record<LiftAction, Advice> = {
  DO_EARLIER: {
    title: 'Do earlier in the workout',
    short: ({ advice }) => `Do it earlier, it usually comes ${ordinal(advice!.position)}`,
    why: (one) =>
      `${one ? 'It is stuck and comes' : 'They are stuck and come'} late, when you are tired. Strength grows most in what you do first.`,
  },
  LEAVE_A_REP: {
    title: 'Leave one rep in the tank',
    short: ({ advice }) => `Leave a rep in the tank, your sets average RPE ${formatDecimal(advice!.averageRpe ?? 10)}`,
    why: (one) =>
      `${one ? 'It is' : 'They are'} stuck while nearly every set goes to the limit. For strength that adds little and it tires a lot. Save it for the last set.`,
  },
  ADD_SETS: {
    title: 'Add a set',
    short: ({ advice, exercise }) =>
      `Add a set, ${muscleName(exercise.primaryMuscle).toLowerCase()} get only ${formatDecimal(advice!.muscleSets)} a week`,
    why: (one) => `${one ? 'It is stuck and its' : 'They are stuck and their'} main muscle gets few sets a week.`,
  },
  CHANGE_REPS: {
    title: 'Try other reps for a few weeks',
    short: ({ advice }) => `Try sets of ${advice!.otherReps.min}–${advice!.otherReps.max} for a few weeks`,
    why: (one) => `${one ? 'It is' : 'They are'} stuck without a clear reason, so a change is worth a try.`,
  },
  TRAIN_MORE_OFTEN: {
    title: 'Do weekly, or ignore the trend',
    short: ({ advice }) => `Do it weekly, now it is about every ${advice!.daysBetween} days`,
    why: (one) =>
      `You do ${one ? 'it' : 'them'} too seldom to build on last time. If ${one ? 'it only stands' : 'they only stand'} in when a machine is taken, that is fine.`,
  },
}
/** What pays off soonest comes first. */
const order = Object.keys(actions) as LiftAction[]

function ordinal(position: number) {
  const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }
  return `${position}${suffix[new Intl.PluralRules('en-GB', { type: 'ordinal' }).select(position)]}`
}

export const shortAdvice = (lift: LiftStatus) => lift.advice && actions[lift.advice.action].short(lift)

/** Stuck lifts by what to try, as ten separate tips would be nine too many. */
export function liftTips(lifts: LiftStatus[]): Tip[] {
  const byAction = Map.groupBy(lifts, (lift) => lift.advice?.action)
  return order.flatMap((action) => {
    const stuck = byAction.get(action)
    if (!stuck) return []
    return [
      {
        key: action,
        title: (
          <>
            {actions[action].title}:{' '}
            {stuck.map(({ exercise }, index) => (
              <Fragment key={exercise.id}>
                {index > 0 && ', '}
                <LiftLink exercise={exercise} className="underline decoration-line underline-offset-4" />
              </Fragment>
            ))}
          </>
        ),
        why: actions[action].why(stuck.length === 1),
      },
    ]
  })
}

/** One lift, for its own page. */
export const liftTip = (lift: LiftStatus): Tip[] =>
  lift.advice ? [{ key: lift.exercise.id, title: shortAdvice(lift), why: actions[lift.advice.action].why(true) }] : []

export const isShort = (row: MuscleHistoryRow, target: SetTarget) => row.hasTarget && row.recentSets < target.min
export const isPlenty = (row: MuscleHistoryRow, target: SetTarget) => row.hasTarget && row.recentSets > target.max

export function muscleTips(rows: MuscleHistoryRow[], target: SetTarget): Tip[] {
  const short = rows.filter((row) => isShort(row, target)).sort((a, b) => a.recentSets - b.recentSets)
  const plenty = rows.filter((row) => isPlenty(row, target))
  return [
    ...short.map((row) => {
      const main = row.exercises.find(({ exercise }) => exercise.primaryMuscle === row.muscle)
      const name = muscleName(row.muscle)
      return {
        key: row.muscle,
        title:
          row.recentSets === 0 ? `Nothing trains your ${name.toLowerCase()}` : `More sets for ${name.toLowerCase()}`,
        why: (
          <>
            {row.recentSets > 0 && `${formatDecimal(row.recentSets)} sets a week, where ${target.min} or more grows better. `}
            {main ? (
              <>
                Add a set of <LiftLink exercise={main.exercise} className="underline" />.
              </>
            ) : (
              'No direct work in the last four weeks. Add an exercise if you want growth there.'
            )}
          </>
        ),
      }
    }),
    ...plenty.map((row) => ({
      key: row.muscle,
      title: `Fewer sets for ${muscleName(row.muscle).toLowerCase()}`,
      why: `${formatDecimal(row.recentSets)} sets a week. Past ${target.max} each extra set adds little, so spend some elsewhere.`,
    })),
  ]
}

export const NextWeekLink = () => (
  <Link to="/routines" hash="next-week" className="text-sm font-medium hover:underline">
    See next week's plan
  </Link>
)
