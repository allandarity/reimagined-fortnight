import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { WorkoutSummary } from '../api/generated'
import { addDays, addMonths, formatDay, formatMonth, formatWeek, parseDay, weekStart } from '../lib/dates'

interface Props {
  workouts: WorkoutSummary[]
  /** The week or day to open at. */
  day: string
  onPick: () => void
}

/** A month at a time: a day with a workout opens its first one, the row it is in opens the week. */
export function WorkoutCalendar({ workouts, day, onPick }: Props) {
  const [month, setMonth] = useState(`${day.slice(0, 7)}-01`)
  const byDay = Map.groupBy(workouts, (workout) => workout.startedAt.slice(0, 10))
  const first = workouts[0]?.startedAt.slice(0, 7) ?? month.slice(0, 7)
  const last = workouts.at(-1)?.startedAt.slice(0, 7) ?? month.slice(0, 7)
  const monday = weekStart(month)
  const weeks = Array.from({ length: 6 }, (_, index) => addDays(monday, index * 7)).filter(
    (start) => start < addMonths(month, 1),
  )
  const step = 'rounded p-1.5 text-muted hover:bg-well hover:text-ink disabled:opacity-30'
  return (
    <div className="p-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Month before"
          disabled={month.slice(0, 7) <= first}
          onClick={() => setMonth(addMonths(month, -1))}
          className={step}
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <strong aria-live="polite" className="font-semibold">
          {formatMonth(month)}
        </strong>
        <button
          type="button"
          aria-label="Month after"
          disabled={month.slice(0, 7) >= last}
          onClick={() => setMonth(addMonths(month, 1))}
          className={step}
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
      <table className="border-separate border-spacing-y-1 text-center">
        <thead>
          <tr className="text-xs text-muted">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => (
              <th key={name} scope="col" className="w-9 font-medium">
                {name}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Week</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((start) => {
            const selected = start === weekStart(day)
            return (
              <tr key={start} className={selected ? 'bg-well' : ''}>
                {Array.from({ length: 7 }, (_, index) => {
                  const date = addDays(start, index)
                  const trained = byDay.get(date)
                  const names = trained?.map((workout) => workout.title).join(' and ')
                  const faded = date.slice(0, 7) === month.slice(0, 7) ? '' : 'opacity-40'
                  return (
                    <td key={date} className={`p-0 first:rounded-l-md ${faded}`}>
                      {trained ? (
                        <Link
                          to="/workouts/$id"
                          params={{ id: trained[0]!.id }}
                          onClick={onPick}
                          title={names}
                          aria-label={`${formatDay(date)}, ${names}`}
                          className="mx-auto flex size-9 items-center justify-center rounded-full bg-accent/15 font-semibold hover:bg-accent/30"
                        >
                          {parseDay(date).getDate()}
                        </Link>
                      ) : (
                        <span className="flex size-9 items-center justify-center text-muted">
                          {parseDay(date).getDate()}
                        </span>
                      )}
                    </td>
                  )
                })}
                <td className="rounded-r-md p-0 pl-2">
                  <Link
                    to="/"
                    search={{ week: start }}
                    onClick={onPick}
                    aria-current={selected ? 'date' : undefined}
                    aria-label={`Week of ${formatWeek(start, addDays(start, 6))}`}
                    className="block rounded-md border border-line bg-card px-2 py-1.5 text-xs font-medium hover:border-muted"
                  >
                    Week
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
