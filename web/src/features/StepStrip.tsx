import { Link } from '@tanstack/react-router'
import { Check, X } from 'lucide-react'
import { addDays, formatWeekday, formatWeekdayName } from '../lib/dates'
import { formatWhole } from '../lib/format'
import { useSteps, verdictOf } from './steps'

/** The steps of a week under its workouts, day by day. Nothing for a week without any. */
export function StepStrip({ start }: { start: string }) {
  const steps = useSteps().data?.days ?? []
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  if (!steps.some(({ date }) => days.includes(date))) return null
  return (
    <ol aria-label="Steps this week" className="grid grid-cols-7 gap-1 md:gap-2">
      {days.map((date) => {
        const day = steps.find((each) => each.date === date)
        const verdict = day && verdictOf(day)
        const Icon = verdict === 'Reached' ? Check : verdict === 'Missed' ? X : null
        return (
          <li key={date} className="min-w-0">
            <span aria-hidden className="block text-center text-xs text-muted md:hidden">
              {formatWeekdayName(date)}
            </span>
            {day ? (
              <Link
                to="/steps"
                aria-label={`${formatWeekday(date)}: ${formatWhole(day.steps)} steps${day.goal ? `, goal ${formatWhole(day.goal)}: ${verdict?.toLowerCase()}` : ''}`}
                className="flex items-center justify-center gap-1 rounded-lg bg-card px-0.5 py-1.5 text-xs ring-line hover:ring-1 max-md:flex-col max-md:gap-0.5 md:justify-start md:rounded-xl md:px-3 md:text-sm"
              >
                <span className="truncate max-md:tracking-tight">
                  {formatWhole(day.steps)} <span className="text-muted max-xl:hidden">steps</span>
                </span>
                {Icon && <Icon aria-hidden className={`size-4 shrink-0 md:ml-auto ${verdict === 'Missed' ? 'text-muted' : 'text-accent'}`} />}
              </Link>
            ) : (
              <span className="block rounded-lg bg-card/50 px-1 py-1.5 text-center text-xs text-muted md:rounded-xl md:px-3 md:text-left md:text-sm">
                <span aria-hidden>–</span>
                <span className="sr-only">{formatWeekday(date)}: no steps filled in</span>
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
