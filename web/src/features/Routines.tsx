import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Routine, WeekPlan } from '../api/generated'
import { listRoutinesOptions } from '../api/generated/@tanstack/react-query.gen'
import { formatDay, formatShortDay, formatWeek } from '../lib/dates'
import { plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { planOf, setsOf } from './nextSets'

export const useRoutines = () => useQuery(listRoutinesOptions({ query: { person: usePerson() } }))

/** The one whose turn it is first, then the one done longest ago. */
export const inTurn = (routines: Routine[], nextId?: string | null) =>
  routines.toSorted(
    (a, b) => Number(b.id === nextId) - Number(a.id === nextId) || (a.lastDone ?? '').localeCompare(b.lastDone ?? ''),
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
          <span className="shrink-0 text-muted tabular-nums">{plural(setsOf(planOf(routine, plan)), 'set')}</span>,
        ),
      )}
      {!!plan?.workouts.length && item(NEXT_WEEK, 'Next week', formatWeek(plan.start, plan.end), <CalendarDays aria-hidden className="size-4 text-muted" />)}
      {earlier.length > 0 && <li className="px-3 pt-3 pb-1 text-sm text-muted max-lg:hidden">Not done in the last six weeks</li>}
      {earlier.map((routine) => item(routine.id, routine.name, `Last done ${formatDay(routine.lastDone ?? '')}`))}
    </ul>
  )
}
