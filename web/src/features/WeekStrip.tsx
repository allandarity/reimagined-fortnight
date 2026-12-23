import { Link } from '@tanstack/react-router'
import type { WorkoutSummary } from '../api/generated'
import { addDays, formatWeekdayName, parseDay, toDay } from '../lib/dates'

interface Props {
  /** The Monday. */
  start: string
  workouts: WorkoutSummary[]
  /** The workout that is on screen. */
  current?: string
}

/** The workouts of a week on their days, one step from each other. */
export function WeekStrip({ start, workouts, current }: Props) {
  const today = toDay(new Date())
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  return (
    <ol aria-label="Workouts this week" className="grid grid-cols-1 gap-2 md:grid-cols-7">
      {days.map((day) => {
        const trained = workouts.filter((workout) => workout.startedAt.startsWith(day))
        return (
          <li key={day} className={`flex min-w-0 gap-2 md:flex-col ${trained.length ? '' : 'max-md:hidden'}`}>
            <span className={`w-14 shrink-0 pt-2 text-sm md:w-auto md:pt-0 ${trained.length ? '' : 'text-muted'}`}>
              {formatWeekdayName(day)} {parseDay(day).getDate()}
            </span>
            {trained.length === 0 && (
              <span className="flex-1 min-h-10 rounded-lg border border-dashed border-line p-2.5 text-sm text-muted">
                {day > today ? <span className="sr-only">Still to come</span> : 'Rest'}
              </span>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {trained.map((workout) => (
                <Link
                  key={workout.id}
                  to="/workouts/$id"
                  params={{ id: workout.id }}
                  aria-current={workout.id === current ? 'page' : undefined}
                  className="flex flex-1 flex-col rounded-lg border border-line bg-card p-2.5 text-sm hover:border-muted max-md:flex-row max-md:items-baseline max-md:gap-x-3 max-md:py-2 aria-[current=page]:border-accent aria-[current=page]:ring-1 aria-[current=page]:ring-accent"
                >
                  <span className="min-w-0 truncate font-medium max-md:flex-1">{workoutName(workout)}</span>
                  <span className="text-muted">{workout.workingSets} sets</span>
                  {workout.liftsCompared > 0 && (
                    <span className="text-muted">
                      {workout.liftsImproved} of {workout.liftsCompared} up
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** The routine says more than "Morning workout". */
export const workoutName = (workout: WorkoutSummary) =>
  workout.routineMatched && workout.routine ? workout.routine.name : workout.title
