import type { PlannedExercise } from '../api/generated'
import { formatWeight } from '../lib/format'
import { groupsOf, stepsOf, typeOf } from './nextSets'

/** All sets of an exercise, a line for each weight. What differs from last time is marked. */
export const SetLines = ({ lift }: { lift: PlannedExercise }) => (
  <span className="flex flex-col gap-1 tabular-nums">
    {groupsOf(stepsOf(lift)).map((steps, index) => {
      const { set, otherWeight } = steps[0]!
      const kind = typeOf(set) ?? (steps.some((step) => step.set.kind === 'EXTRA') ? 'extra set' : null)
      return (
        <span key={index} className="flex flex-wrap items-center gap-x-1 gap-y-1">
          <span className="min-w-18">
            <Mark on={otherWeight}>{set.weightKg == null ? 'Reps' : formatWeight(set.weightKg)}</Mark>
          </span>
          <span aria-hidden className="text-muted">
            ×
          </span>
          {steps.map((step, place) => (
            <span key={place} className="min-w-7 text-center">
              <Mark on={step.isNew}>{step.set.reps}</Mark>
            </span>
          ))}
          {kind && <span className="text-xs text-muted">{kind}</span>}
        </span>
      )
    })}
  </span>
)

const Mark = ({ on, children }: { on: boolean; children: string | number }) =>
  on ? (
    // As wide as without the colour, so the numbers stay under each other
    <mark className="-mx-1 rounded bg-next px-1 py-0.5 font-semibold text-next-ink">{children}</mark>
  ) : (
    <span className="font-semibold">{children}</span>
  )

/** What the marks mean. Goes once with every list that has them. */
export const MarkLegend = () => (
  <p className="flex items-center gap-2 text-sm text-muted">
    <span aria-hidden className="size-3.5 rounded bg-next" />
    Different from last time
  </p>
)
