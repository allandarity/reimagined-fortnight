import type { LoggedSet, ReviewedExercise } from '../api/generated'
import { RecordBadge, VerdictBadge } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { formatDay } from '../lib/dates'
import { describeRecord, formatEstimate, formatSet } from '../lib/format'
import { LiftLink } from './LiftLink'
import { NextTargetLine } from './NextTargetLine'

/** What was done, how it compares and what comes next. */
export function ExerciseReview({ reviewed }: { reviewed: ReviewedExercise }) {
  const { exercise, comparison, sets, records, notes, nextTarget } = reviewed
  const comparable = comparison.topSet != null
  return (
    <Card title={<LiftLink exercise={exercise} />} actions={comparable && <VerdictBadge comparison={comparison} />}>
      {notes && <p className="text-sm whitespace-pre-line text-muted">{notes}</p>}
      <ol className="flex flex-col text-sm">
        {numbered(sets).map(({ set, number }, index) => (
          <li key={index} className="flex items-baseline gap-3 border-b border-line py-1.5 last:border-0">
            <span className="w-16 shrink-0 text-muted">{number}</span>
            <span className="flex-1 tabular-nums">{formatSet(set)}</span>
            {set.rpe != null && <span className="text-muted tabular-nums">RPE {set.rpe}</span>}
          </li>
        ))}
      </ol>
      {records.length > 0 && (
        <ul className="flex flex-col gap-1">
          {records.map((record) => {
            const { title, detail } = describeRecord(record)
            return (
              <li key={record.kind}>
                <RecordBadge>
                  {title} {detail && <span className="font-normal text-muted">{detail}</span>}
                </RecordBadge>
              </li>
            )
          })}
        </ul>
      )}
      {comparison.previousDate && comparison.previousTopSet && (
        <p className="text-sm text-muted">
          Last time, {formatDay(comparison.previousDate)}: top set {formatSet(comparison.previousTopSet)}
          {comparison.previousE1rmKg != null && comparison.e1rmKg != null && (
            <>
              , estimated 1RM {formatEstimate(comparison.previousE1rmKg)} → {formatEstimate(comparison.e1rmKg)}
            </>
          )}
        </p>
      )}
      {nextTarget && <NextTargetLine target={nextTarget} />}
    </Card>
  )
}

const typeNames = { WARMUP: 'Warm-up', DROPSET: 'Drop set', FAILURE: 'To failure' }

/** Hevy numbers the normal sets and names the others. */
function numbered(sets: LoggedSet[]) {
  let count = 0
  return sets.map((set) => ({ set, number: set.type === 'NORMAL' ? `Set ${++count}` : typeNames[set.type] }))
}
