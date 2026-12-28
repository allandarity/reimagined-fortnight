import { Link } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import type { PlannedExercise, Routine, WeekPlan } from '../api/generated'
import { TrendBadge } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { formatDay, formatWeekdayName } from '../lib/dates'
import { explainReason, formatCompact, formatVolume, plural } from '../lib/format'
import { LiftLink } from './LiftLink'
import { formatNextSet, planOf, type Step, stepsOf, typeOf, volumeOf } from './nextSets'
import { MarkLegend } from './SetLines'
import { VolumeChange } from './VolumeAgainst'

interface Props {
  routine: Routine
  nextId?: string | null
  plan?: WeekPlan
}

/**
 * A routine with its improvements worked in, to copy into Hevy: every set in a box of its own, in the order you do them. Targets
 * build on the last session of an exercise in any routine, so they don't change until you train it.
 */
export function RoutineSheet({ routine, nextId, plan }: Props) {
  const lifts = planOf(routine, plan)
  const turns = plan?.workouts.filter((workout) => workout.routine.id === routine.id) ?? []
  return (
    <Card
      className="@container"
      title={
        <Link to="/routines/$id" params={{ id: routine.id }} className="text-xl font-bold hover:underline">
          {routine.name}
        </Link>
      }
      help="Your heaviest sets get a new target, which builds on the last time you did the exercise in any routine. Lighter sets and drop sets stay as they were. An extra set has fewer reps when the one before it takes everything."
      note={[
        routine.lastDone ? `${plural(routine.sessions, 'time')}, last on ${formatDay(routine.lastDone)}` : 'Not done yet',
        turns.length > 0 && `next week on ${turns.map(({ date }) => formatWeekdayName(date)).join(' and ')}`,
        routine.saved && 'your own plan',
      ]
        .filter(Boolean)
        .join(', ')}
      actions={
        routine.id === nextId && <strong className="rounded bg-next px-2 py-0.5 text-sm font-semibold text-next-ink">Next up</strong>
      }
    >
      <VolumeSoFar volumes={routine.volumesKg} planned={volumeOf(lifts)} />
      <MarkLegend />
      <ol aria-label={`What to do in ${routine.name}`} className="flex min-w-0 flex-col text-sm">
        {lifts.map((lift) => (
          <Lift key={lift.exercise.id} lift={lift} />
        ))}
      </ol>
    </Card>
  )
}

function Lift({ lift }: { lift: PlannedExercise }) {
  const steps = stepsOf(lift)
  const tired = steps.some(({ fewerThanBefore }) => fewerThanBefore)
  const { exercise, sets, nextTarget, volume, trend, changePercent, timesDone, timesPossible } = lift
  return (
    <li className="border-t border-line first:border-0">
      <details className="group">
        <summary className="grid list-none grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-3 gap-y-2 rounded py-3 hover:bg-well @3xl:grid-cols-[14rem_minmax(0,1fr)_1rem] [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="font-semibold">{exercise.name}</span>
            <span className="block text-muted tabular-nums">
              {plural(sets, 'set')}
              {volume && `, ${formatVolume(volume.lastSessionKg)} last time`}
            </span>
          </span>
          <span className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5 @max-3xl:order-last @max-3xl:col-span-2">
            {steps.map((step, index) => (
              <SetBox key={index} step={step} />
            ))}
          </span>
          <ChevronDown aria-hidden className="size-4 text-muted group-open:rotate-180" />
        </summary>
        <dl className="mb-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-lg bg-well px-3 py-2">
          {nextTarget && (
            <>
              <dt className="text-muted">Why</dt>
              <dd>{explainReason(nextTarget)}</dd>
            </>
          )}
          {tired && (
            <>
              <dt className="text-muted">Extra set</dt>
              <dd>The set before it takes everything, so expect fewer reps.</dd>
            </>
          )}
          {volume && (
            <>
              <dt className="text-muted">Volume</dt>
              <dd className="tabular-nums">
                {formatVolume(volumeOf([lift]))} with these sets, <VolumeChange now={volumeOf([lift])} before={volume.lastSessionKg} />{' '}
                against last time
              </dd>
            </>
          )}
          {trend && (
            <>
              <dt className="text-muted">Trend</dt>
              <dd>
                <TrendBadge trend={trend} changePercent={changePercent} />
              </dd>
            </>
          )}
          {!!timesPossible && (
            <>
              <dt className="text-muted">Done</dt>
              <dd>
                {timesDone} of the last {timesPossible} times
              </dd>
            </>
          )}
          <dt className="text-muted">More</dt>
          <dd>
            <LiftLink exercise={exercise} className="underline" />
          </dd>
        </dl>
      </details>
    </li>
  )
}

const SetBox = ({ step }: { step: Step }) => (
  <span className={`flex flex-col rounded-md px-2 py-1 tabular-nums ${step.isNew ? 'next-up' : 'bg-well'}`}>
    <span className="font-semibold whitespace-nowrap">{formatNextSet(step.set)}</span>
    <span className="text-xs text-muted">{describe(step)}</span>
  </span>
)

function describe({ set, before, otherWeight, reps }: Step) {
  if (set.kind === 'EXTRA') return 'extra set'
  if (before && otherWeight) return `was ${formatNextSet({ ...set, weightKg: before.weightKg, reps: before.reps ?? 0 })}`
  if (before && reps !== 0) return `was ${before.reps}`
  return typeOf(set) ?? 'the same'
}

/** What the bars in the list were about, with their numbers and next to what this plan makes. */
function VolumeSoFar({ volumes, planned }: { volumes: number[]; planned: number }) {
  if (volumes.length === 0 || planned === 0) return null
  const most = Math.max(planned, ...volumes)
  const bar = (label: string, value: number, look: string) => (
    <li key={label} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-xs tabular-nums">
      <span className="font-semibold">{formatCompact(value)}</span>
      <span aria-hidden className="flex h-12 w-full items-end">
        <span className={`w-full rounded-t-sm ${look}`} style={{ height: `${(value / most) * 100}%` }} />
      </span>
      <span className="h-8 text-center text-muted">{label}</span>
    </li>
  )
  const last = volumes.at(-1)!
  return (
    <div className="grid grid-cols-1 items-center gap-x-6 gap-y-3 @2xl:grid-cols-[minmax(0,1fr)_22rem]">
      <p className="text-sm">
        <strong className="text-xl font-bold tabular-nums">{formatVolume(planned)}</strong>
        <span className="block text-muted">
          if you get every set. Last time was {formatVolume(last)}, the difference is{' '}
          <VolumeChange now={planned} before={last} />.
        </span>
      </p>
      <ol aria-label="Volume in kg, the last times and with this plan" className="flex min-w-0 items-end gap-1.5">
        {volumes.map((value, index) => {
          const ago = volumes.length - index
          return bar(ago === 1 ? 'last time' : `${ago} ago`, value, ago === 1 ? 'bg-level' : 'bg-level/50')
        })}
        {bar('this plan', planned, 'bg-next')}
      </ol>
    </div>
  )
}
