import type { MuscleHistory } from '../../api/generated'
import { formatShortDay } from '../../lib/dates'
import { formatDecimal, muscleName } from '../../lib/format'

/** The steps follow the target instead of splitting the scale evenly, so that a colour means something. */
function steps({ min, max }: { min: number; max: number }) {
  const light = 'var(--on-sets-light)'
  const dark = 'var(--on-sets-dark)'
  return [
    { from: max + 0.01, label: `Over ${max}`, fill: 'var(--sets-4)', ink: dark },
    { from: min, label: `${min}–${max}`, fill: 'var(--sets-3)', ink: dark },
    { from: min / 2, label: `${min / 2}–${min}`, fill: 'var(--sets-2)', ink: '#0b0b0b' },
    { from: 0.01, label: `Under ${min / 2}`, fill: 'var(--sets-1)', ink: light },
  ]
}

/** On a phone not every week fits, and the last ones matter most. */
const showLastWeeks = (scroller: HTMLElement | null) => scroller?.scrollTo({ left: scroller.scrollWidth })

/** A real table in colour: muscles down, weeks across. */
export function SetsHeatmap({ history }: { history: MuscleHistory }) {
  const scale = steps(history.setTarget)
  const showNumbers = history.weeks.length <= 13
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {scale.toReversed().map((step) => (
          <li key={step.label} className="inline-flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 rounded-xs" style={{ background: step.fill }} />
            {step.label}
          </li>
        ))}
        <li>sets a week</li>
      </ul>
      <div ref={showLastWeeks} className="relative overflow-x-auto">
        <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs">
          <caption className="sr-only">Sets per muscle group and week</caption>
          <colgroup>
            <col className="w-24" />
            {history.weeks.map((week) => (
              <col key={week} className={showNumbers ? 'min-w-9' : 'min-w-3'} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 bg-card">
                <span className="sr-only">Muscle group</span>
              </th>
              {history.weeks.map((week, index) => (
                <th key={week} scope="col" className="h-6 overflow-visible font-normal whitespace-nowrap text-muted">
                  <span className={index % Math.ceil(history.weeks.length / 6) === 0 ? '' : 'sr-only'}>
                    {formatShortDay(week)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.rows.map((row) => (
              <tr key={row.muscle}>
                <th scope="row" className="sticky left-0 bg-card pr-2 text-left text-sm font-normal whitespace-nowrap">
                  {muscleName(row.muscle)}
                </th>
                {row.sets.map((sets, index) => {
                  const step = scale.find((candidate) => sets >= candidate.from)
                  const week = history.weeks[index] ?? ''
                  return (
                    <td
                      key={week}
                      title={`${muscleName(row.muscle)}, week of ${formatShortDay(week)}: ${formatDecimal(sets)} sets`}
                      className="h-7 rounded-xs text-center tabular-nums hover:outline-2 hover:outline-ink"
                      style={{ background: step?.fill ?? 'var(--well)', color: step?.ink ?? 'var(--muted)' }}
                    >
                      <span className={showNumbers ? '' : 'sr-only'}>{formatDecimal(sets)}</span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
