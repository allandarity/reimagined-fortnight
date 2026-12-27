import { ChevronDown } from 'lucide-react'
import type { PlannedExercise } from '../api/generated'
import { TrendBadge } from '../components/ui/Badges'
import { formatShortDay } from '../lib/dates'
import { explainReason, formatSetChange, formatSets, formatTarget, formatVolume, targetHint } from '../lib/format'
import { LiftLink } from './LiftLink'
import { VolumeChange } from './VolumeAgainst'

interface Props {
  label: string
  exercises: PlannedExercise[]
  /** Sets to add or take away, by exercise. */
  changes?: Map<string, number>
  /** For lifts that aren't in a routine. */
  withoutSets?: boolean
}

/** A routine as something to take to the gym. A row has what to do and the volume to beat, and opens for the rest. */
export const PlanRows = ({ label, exercises, changes, withoutSets }: Props) => (
  <ol aria-label={label} className="flex min-w-0 flex-col text-sm">
    {exercises.map((planned) => (
      <Row
        key={planned.exercise.id}
        planned={planned}
        change={changes?.get(planned.exercise.id) ?? 0}
        withoutSets={withoutSets}
      />
    ))}
  </ol>
)

interface RowProps extends Pick<Props, 'withoutSets'> {
  planned: PlannedExercise
  change: number
}

function Row({ planned, change, withoutSets }: RowProps) {
  const { exercise, sets, nextTarget, volume, trend, changePercent, timesDone, timesPossible } = planned
  const hint = nextTarget && targetHint(nextTarget.reason)
  return (
    <li className="border-t border-line first:border-0">
      <details className="group">
        <summary className="grid list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-start gap-x-3 rounded py-2 hover:bg-well [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            {!withoutSets && <span className="text-muted">{sets + change} × </span>}
            <span className="font-medium">{exercise.name}</span>
            {change !== 0 && <Badge>{`${formatSetChange(change)} set`}</Badge>}
            {hint && <Badge>{hint}</Badge>}
          </span>
          <strong className="text-right font-semibold tabular-nums">{nextTarget && formatTarget(nextTarget)}</strong>
          <ChevronDown aria-hidden className="size-4 self-center text-muted group-open:rotate-180" />
          {volume && (
            <span className="col-span-2 text-muted tabular-nums">
              {formatVolume(volume.lastSessionKg)} last time
              {volume.sessionBeforeKg != null && ', '}
              <VolumeChange now={volume.lastSessionKg} before={volume.sessionBeforeKg} />
            </span>
          )}
        </summary>
        <dl className="mb-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-lg bg-well px-3 py-2">
          {nextTarget && (
            <>
              <dt className="text-muted">Last time</dt>
              <dd className="tabular-nums">
                {formatSets(nextTarget.lastSets)}
                {nextTarget.skippedLightDay && (
                  <span className="text-muted"> on {formatShortDay(nextTarget.basedOn)}, before a light day</span>
                )}
              </dd>
              <dt className="text-muted">Why</dt>
              <dd>{explainReason(nextTarget)}</dd>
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

const Badge = ({ children }: { children: string }) => (
  <strong className="ml-2 rounded bg-next text-next-ink px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">{children}</strong>
)
