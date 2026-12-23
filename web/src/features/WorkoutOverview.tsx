import type { WorkoutReview } from '../api/generated'
import { ChangeBars } from '../components/charts/ChangeBars'
import { ChartCard } from '../components/charts/ChartCard'
import { Lines } from '../components/charts/Lines'
import { rpeDomain } from '../components/charts/parts'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { Pair } from '../components/ui/Section'
import { Stat, StatRow } from '../components/ui/Stat'
import {
  doubtAbout,
  formatDecimal,
  formatDuration,
  formatPercent,
  formatSet,
  formatVolume,
  formatVolumeChange,
  formatWhole,
  muscleName,
} from '../lib/format'
import { Improve, liftTips, useImprovements } from './Improve'
import { LiftLink } from './LiftLink'
import { VolumeChange } from './VolumeAgainst'

/** A workout as a whole, before going into its exercises. */
export function WorkoutOverview({ review }: { review: WorkoutReview }) {
  const { summary, exercises } = review
  // Only for lifts not trained since, as advice is about now and not about then
  const open = new Set(exercises.filter(({ nextTarget }) => nextTarget).map(({ exercise }) => exercise.id))
  const { lifts } = useImprovements()
  const tips = liftTips(lifts?.filter((lift) => open.has(lift.exercise.id)) ?? [])
  const before = review.routineHistory.at(-2)
  const changed = exercises.filter(({ comparison }) => comparison.changePercent != null)
  const lifted = exercises.filter(({ comparison }) => comparison.volumeKg > 0)
  const rated = exercises.flatMap(({ exercise, sets }) =>
    sets.filter((set) => set.type !== 'WARMUP' && set.rpe != null).map((set) => ({ exercise, set })),
  )
  return (
    <>
      <Card>
        <StatRow>
          <Stat
            label="Lifts that beat last time"
            value={`${summary.liftsImproved} of ${summary.liftsCompared}`}
            context={summary.records > 0 ? `${summary.records} with a personal record` : undefined}
          />
          <Stat label="Working sets" value={formatWhole(summary.workingSets)} context={`${summary.exercises} exercises`} />
          <Stat
            label="Volume"
            value={formatVolume(summary.volumeKg)}
            context={
              before && (
                <>
                  <VolumeChange now={summary.volumeKg} before={before.volumeKg} /> against the last {before.routine?.name ?? 'time'}
                </>
              )
            }
          />
          <Stat
            label="Duration"
            value={formatDuration(summary.minutes)}
            context={summary.averageRpe != null && `average RPE ${formatDecimal(summary.averageRpe)}`}
          />
        </StatRow>
      </Card>
      {tips.length > 0 && <Improve title="What to improve next time" tips={tips} />}
      <Pair>
        {changed.length > 0 && (
          <Card title="Lift by lift" note="Change in estimated 1RM against the time before.">
            <ChangeBars
              changes={changed.map(({ exercise, comparison }) => ({
                key: exercise.id,
                label: <LiftLink exercise={exercise} />,
                percent: comparison.changePercent ?? 0,
                value: formatPercent(comparison.changePercent ?? 0),
              }))}
            />
          </Card>
        )}
        <Card title="Volume per exercise" note="Weight times reps over all working sets.">
          <UsualBars
            rows={lifted.map(({ exercise, comparison }) => ({
              key: exercise.id,
              label: <LiftLink exercise={exercise} />,
              value: comparison.volumeKg,
              usual: comparison.previousVolumeKg ?? undefined,
              note: comparison.previousVolumeKg ? formatVolumeChange(comparison.volumeKg - comparison.previousVolumeKg) : '',
            }))}
            format={formatVolume}
            valueLabel="This workout"
            usualLabel="Time before"
          />
        </Card>
        <Card title="Sets per muscle group" note="Assisting muscles count for half a set.">
          <UsualBars
            rows={review.muscles.map(({ muscle, sets }) => ({ key: muscle, label: muscleName(muscle), value: sets }))}
            format={formatDecimal}
            valueLabel="Sets"
          />
        </Card>
        {rated.length > 2 && (
          <ChartCard
            title="Effort through the workout"
            note={`The RPE of every set in the order you did them. ${
              summary.allOutSpare > 0
                ? `${summary.allOutSpare} of ${summary.allOutTested} tens were matched by the next set, so they had a rep left.`
                : '10 is nothing left.'
            }`}
            rows={rated}
            rowKey={(_, index) => String(index)}
            columns={[
              { header: 'Exercise', cell: ({ exercise }) => exercise.name },
              { header: 'Set', cell: ({ set }) => formatSet(set) },
              { header: 'RPE', numeric: true, cell: ({ set }) => set.rpe },
              { header: 'Checked', cell: ({ set }) => doubtAbout(set) },
            ]}
          >
            <Lines
              dots
              height={200}
              domain={rpeDomain(rated.map(({ set }) => set.rpe ?? 10))}
              format={(value) => `RPE ${formatDecimal(value)}`}
              series={[{ key: 'rpe', label: 'effort', color: 'var(--accent)' }]}
              points={rated.map(({ exercise, set }, index) => ({
                x: String(index + 1),
                title: `${exercise.name}, ${formatSet(set)}`,
                values: { rpe: set.rpe ?? null },
              }))}
            />
          </ChartCard>
        )}
      </Pair>
    </>
  )
}
