import type { ReactNode } from 'react'
import { addDays, formatMonth, weekStart } from '../../lib/dates'

const fills = ['var(--sets-4)', 'var(--sets-3)', 'var(--sets-2)', 'var(--sets-1)']

/** From the most sets down, as each step ends where the one above it starts. */
function legendOf(starts: number[]) {
  return fills.map((fill, index) => {
    const from = starts[index] ?? 0
    const above = starts[index - 1]
    const label = above == null ? `${from} or more` : from === 0 ? `Under ${above}` : `${from}–${above - 1}`
    return { from, label, fill }
  })
}

interface Props {
  /** The last day to show. */
  until: string
  weeks: number
  days: Map<string, { sets: number }>
  /** Where the three darkest colours start, darkest first. */
  steps?: [number, number, number]
  /** Renders the square of a day with training, normally as a link to it. */
  link: (day: string, look: { className: string; style: { background: string } }) => ReactNode
}

const showLastWeeks = (scroller: HTMLElement | null) => scroller?.scrollTo?.({ left: scroller.scrollWidth })

/** A square per day and a column per week: gaps and streaks stand out without reading a number. */
export function TrainingCalendar({ until, weeks, days, steps: from = [30, 20, 10], link }: Props) {
  const steps = legendOf(from)
  const first = addDays(weekStart(until), -7 * (weeks - 1))
  const starts = Array.from({ length: weeks }, (_, index) => addDays(first, index * 7))
  const square = 'block size-3.5 rounded-xs'
  return (
    <div className="flex flex-col gap-3">
      <div ref={showLastWeeks} className="relative overflow-x-auto pb-1">
        <div className="flex w-max gap-1">
          <div className="sticky left-0 flex flex-col gap-1 bg-card pr-1 pt-5 text-xs leading-3.5 text-muted">
            {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((name, index) => (
              <span key={index} className="h-3.5">
                {name}
              </span>
            ))}
          </div>
          {starts.map((start) => {
            // Named above the week that holds the first of the month
            const firstOfMonth = Array.from({ length: 7 }, (_, day) => addDays(start, day)).find((day) => day.endsWith('-01'))
            return (
              <div key={start} className="flex w-3.5 flex-col gap-1">
                <span className="h-4 text-xs whitespace-nowrap text-muted">
                  {firstOfMonth && formatMonth(firstOfMonth).slice(0, 3)}
                </span>
                {Array.from({ length: 7 }, (_, index) => {
                  const day = addDays(start, index)
                  const trained = days.get(day)
                  if (!trained) return <span key={day} className={`${square} ${day > until ? '' : 'bg-well'}`} />
                  const fill = steps.find((step) => trained.sets >= step.from)!.fill
                  return (
                    <span key={day}>
                      {link(day, { className: `${square} hover:outline-2 hover:outline-ink`, style: { background: fill } })}
                    </span>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {steps.toReversed().map((step) => (
          <li key={step.label} className="inline-flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 rounded-xs" style={{ background: step.fill }} />
            {step.label}
          </li>
        ))}
        <li>working sets</li>
      </ul>
    </div>
  )
}
