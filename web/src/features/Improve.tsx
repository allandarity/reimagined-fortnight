import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronDown, Lightbulb } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import type { LiftAction, LiftStatus, MuscleHistoryRow, SetTarget } from '../api/generated'
import { getMuscleHistoryOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { formatDecimal, formatVolume, formatWeight, muscleName, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { LiftLink } from './LiftLink'

export interface Tip {
  key: string
  /** What to do. */
  title: ReactNode
  /** What makes us say so. */
  why: ReactNode
  /** What it is about, each with its own numbers. */
  items?: { key: string; label: ReactNode; value: ReactNode }[]
}

/** The question every page answers. The first tip is open, the others are one line each until you want to know why. */
export function Improve({ tips, title = 'What to improve', actions }: { tips: Tip[]; title?: string; actions?: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-xl bg-card p-4 sm:px-5">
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
          {tips.map((tip, index) => (
            <li key={tip.key} className="border-t border-line first:border-0">
              <details open={index === 0} className="group">
                <summary className="flex list-none items-baseline gap-3 rounded py-2 text-sm hover:bg-well [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1 font-semibold">{tip.title}</span>
                  {tip.items && <span className="shrink-0 text-sm text-muted">{plural(tip.items.length, 'lift')}</span>}
                  <ChevronDown aria-hidden className="size-4 shrink-0 self-center text-muted group-open:rotate-180" />
                </summary>
                <div className="flex max-w-2xl flex-col gap-2 pb-3 text-sm">
                  <p className="text-muted">{tip.why}</p>
                  {tip.items && (
                    <ul className="flex flex-col">
                      {tip.items.map((item) => (
                        <li key={item.key} className="flex justify-between gap-3 py-1">
                          <span className="min-w-0">{item.label}</span>
                          <span className="shrink-0 text-right text-muted tabular-nums">{item.value}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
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
  why: (one: boolean) => string
  /** The numbers of one lift. */
  facts: (lift: LiftStatus) => string
  /** Lifts one after the other, for what matters less. */
  inLine?: boolean
  /** Title and numbers in one line, for next to the lift. */
  short: (lift: LiftStatus) => string
}

const spare = ({ advice }: LiftStatus) => `${advice!.allOutSpare} of ${advice!.allOutTested} sets`
const volumes = ({ volume }: LiftStatus) => `${formatVolume(volume.beforeKg ?? 0)} → ${formatVolume(volume.recentKg)} a week`
/** With a weight to start at, as reps alone are no use at the rack. */
function otherReps({ advice, currentE1rmKg }: LiftStatus) {
  const { min, max } = advice!.otherReps
  const weight = currentE1rmKg && Math.round(currentE1rmKg / (1 + (min + max) / 2 / 30) / 2.5) * 2.5
  return `sets of ${min}–${max}${weight ? ` at about ${formatWeight(weight)}` : ''}`
}

/** In the order they are shown, what is free to try first. */
const actions: Record<LiftAction, Advice> = {
  PUSH_FIRST_SET: {
    title: "These 10s weren't 10s",
    why: () => 'The next set matched them, so there was a rep left. Go for one more rep on the first set.',
    facts: spare,
    short: (lift) => `One more rep on set 1: ${spare(lift)} at RPE 10 had one left`,
  },
  RESTORE_VOLUME: {
    title: 'Get the volume back',
    why: (one) => `${one ? 'It' : 'They'} stopped going up while doing less than in the four weeks before.`,
    facts: volumes,
    short: (lift) => `Get the volume back: ${volumes(lift)}`,
  },
  HOLD_VOLUME: {
    title: "Don't add more sets yet",
    why: (one) => `The volume went up and strength hasn't followed. Keep ${one ? 'it' : 'them'} here for a few weeks first.`,
    facts: volumes,
    short: (lift) => `Don't add more sets yet: ${volumes(lift)}`,
  },
  ADD_SETS: {
    title: 'Add a set',
    why: (one) => `${one ? 'It is stuck and its' : 'They are stuck and their'} main muscle gets few sets a week.`,
    facts: ({ advice, exercise }) => `${muscleName(exercise.primaryMuscle)} ${formatDecimal(advice!.muscleSets)} sets a week`,
    short: ({ advice, exercise }) =>
      `Add a set: ${muscleName(exercise.primaryMuscle).toLowerCase()} get only ${formatDecimal(advice!.muscleSets)} a week`,
  },
  REST_LONGER: {
    title: 'Rest longer between sets',
    why: () => 'The second set loses a quarter of the reps or more. Another minute of rest keeps more of them, and the volume.',
    facts: ({ advice }) => `${advice!.firstSetReps} reps, then ${advice!.secondSetReps}`,
    short: ({ advice }) => `Rest longer: ${advice!.firstSetReps} reps in set 1, then ${advice!.secondSetReps}`,
  },
  CHANGE_REPS: {
    title: 'Try other reps for a few weeks',
    why: (one) => `${one ? 'It is' : 'They are'} stuck, and effort, rest and volume all look fine.`,
    facts: otherReps,
    short: (lift) => `Or try ${otherReps(lift)} for a few weeks`,
  },
  TRAIN_MORE_OFTEN: {
    title: 'Do weekly, or ignore the trend',
    why: (one) =>
      `You do ${one ? 'it' : 'them'} too seldom to build on last time. If ${one ? 'it only stands' : 'they only stand'} in when a machine is taken, that is fine.`,
    facts: ({ advice }) => `every ${advice!.daysBetween} days`,
    inLine: true,
    short: ({ advice }) => `Do it weekly, now it is about every ${advice!.daysBetween} days`,
  },
}
const order = Object.keys(actions) as LiftAction[]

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
        title: actions[action].title,
        why: actions[action].why(stuck.length === 1),
        ...(actions[action].inLine
          ? {
              why: (
                <>
                  {actions[action].why(stuck.length === 1)}{' '}
                  {stuck.map((lift, index) => (
                    <Fragment key={lift.exercise.id}>
                      {index > 0 && ', '}
                      <LiftLink exercise={lift.exercise} className="text-ink" /> ({actions[action].facts(lift)})
                    </Fragment>
                  ))}
                  .
                </>
              ),
            }
          : {
              items: stuck.map((lift) => ({
                key: lift.exercise.id,
                label: <LiftLink exercise={lift.exercise} />,
                value: actions[action].facts(lift),
              })),
            }),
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
  <Link to="/routines" search={{ view: 'next-week' }} className="text-sm font-medium hover:underline">
    See next week's plan
  </Link>
)
