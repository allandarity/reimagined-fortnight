import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CalendarDays } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Routine, WeekPlan } from '../api/generated'
import { listRoutinesOptions } from '../api/generated/@tanstack/react-query.gen'
import { MiniBars } from '../components/charts/MiniBars'
import { Card } from '../components/ui/Card'
import { formatDay, formatShortDay, formatWeek, formatWeekday } from '../lib/dates'
import { formatVolume, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'
import { PlanRows } from './PlanRows'
import { VolumeChange } from './VolumeAgainst'

export const useRoutines = () => useQuery(listRoutinesOptions({ query: { person: usePerson() } }))

/** The one whose turn it is first, then the one done longest ago. */
export const inTurn = (routines: Routine[], nextId?: string | null) =>
  routines.toSorted(
    (a, b) => Number(b.id === nextId) - Number(a.id === nextId) || (a.lastDone ?? '').localeCompare(b.lastDone ?? ''),
  )

/** What next week's plan changes about a routine, by exercise. */
export const setChanges = (plan: WeekPlan | undefined, routine: string) =>
  new Map(
    plan?.workouts
      .find((workout) => workout.routine.id === routine)
      ?.exercises.map((each) => [each.exercise.id, each.sets - each.usualSets]),
  )

interface ListProps {
  /** The ones in use, in turn. */
  current: Routine[]
  earlier: Routine[]
  nextId?: string | null
  plan?: WeekPlan
  picked: string
  onPick: (key: string) => void
}

export const NEXT_WEEK = 'next-week'

/** Everything there is to pick on the routines page. A row that scrolls sideways on a phone. */
export function RoutineList({ current, earlier, nextId, plan, picked, onPick }: ListProps) {
  const item = (key: string, name: string, note: string, extra?: ReactNode) => (
    <li key={key} className="max-lg:w-44 max-lg:shrink-0">
      <button
        type="button"
        aria-pressed={key === picked}
        onClick={() => onPick(key)}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-well aria-pressed:picked"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{name}</span>
          <span className="block truncate text-muted">{note}</span>
        </span>
        {extra}
      </button>
    </li>
  )
  return (
    <ul className="flex gap-1 max-lg:overflow-x-auto lg:flex-col">
      {current.map((routine) =>
        item(
          routine.id,
          routine.name,
          routine.id === nextId ? 'Next up' : routine.lastDone ? `Last done ${formatShortDay(routine.lastDone)}` : 'Not done yet',
          <span className="w-14 shrink-0 max-lg:hidden">
            <MiniBars values={routine.volumesKg} />
          </span>,
        ),
      )}
      {!!plan?.workouts.length && item(NEXT_WEEK, 'Next week', formatWeek(plan.start, plan.end), <CalendarDays aria-hidden className="size-4 text-muted" />)}
      {earlier.length > 0 && <li className="px-3 pt-3 pb-1 text-sm text-muted max-lg:hidden">Not done in the last six weeks</li>}
      {earlier.map((routine) => item(routine.id, routine.name, `Last done ${formatDay(routine.lastDone ?? '')}`))}
    </ul>
  )
}

/**
 * A routine with its improvements worked in, to copy into Hevy. Targets build on the last session of an exercise in any
 * routine, so they don't change until you train it.
 */
export function RoutinePanel({ routine, nextId, plan }: { routine: Routine; nextId?: string | null; plan?: WeekPlan }) {
  const turns = plan?.workouts.filter((workout) => workout.routine.id === routine.id) ?? []
  return (
    <Card
      title={
        <Link to="/routines/$id" params={{ id: routine.id }} className="text-xl font-bold hover:underline">
          {routine.name}
        </Link>
      }
      help="What to improve is worked in. Update all of them in Hevy in one go: each target builds on the last time you did the exercise, for your heaviest sets."
      note={[
        routine.lastDone ? `${plural(routine.sessions, 'time')}, last on ${formatDay(routine.lastDone)}` : 'Not done yet',
        turns.length > 0 && `next week on ${turns.map(({ date }) => formatWeekday(date).split(',')[0]).join(' and ')}`,
        routine.saved && 'your own plan',
      ]
        .filter(Boolean)
        .join(', ')}
      actions={
        routine.id === nextId && <strong className="rounded bg-next text-next-ink px-2 py-0.5 text-sm font-semibold">Next up</strong>
      }
    >
      <VolumeLine volumes={routine.volumesKg} />
      <PlanRows label={`What to do in ${routine.name}`} exercises={routine.exercises} changes={setChanges(plan, routine.id)} />
    </Card>
  )
}

function VolumeLine({ volumes }: { volumes: number[] }) {
  const last = volumes.at(-1)
  if (!last) return null
  return (
    <p className="text-sm">
      <strong className="font-semibold tabular-nums">{formatVolume(last)}</strong>{' '}
      <span className="text-muted">
        last time
        {volumes.length > 1 && (
          <>
            , <VolumeChange now={last} before={volumes.at(-2)} /> against the time before. Usually {formatVolume(mean(volumes))}.
          </>
        )}
      </span>
    </p>
  )
}
