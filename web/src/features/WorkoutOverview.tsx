import type { TargetOutcome, WorkoutReview } from '../api/generated'
import { ChangeBars } from '../components/charts/ChangeBars'
import { ChartCard } from '../components/charts/ChartCard'
import { Lines } from '../components/charts/Lines'
import { MiniBars } from '../components/charts/MiniBars'
import { rpeDomain } from '../components/charts/parts'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { Cockpit } from '../components/ui/Cockpit'
import { Table } from '../components/ui/Table'
import {
  doubtAbout,
  formatDecimal,
  formatDuration,
  formatPercent,
  formatSet,
  formatTarget,
  formatVolume,
  formatVolumeChange,
  formatWhole,
  muscleName,
  plural,
} from '../lib/format'
import { Improve, liftTips, useLifts } from './Improve'
import { LiftLink } from './LiftLink'
import { doneForTarget } from './targetResult'
import { VolumeChange } from './VolumeAgainst'
import { WorkoutChart, type WorkoutMeasure, workoutShape } from './WorkoutHistory'

/** A workout as a whole, before going into its exercises. */
export function WorkoutOverview({ review }: { review: WorkoutReview }) {
  const { summary, exercises } = review
  // Only for lifts not trained since, as a tip is about now and not about then
  const open = new Set(exercises.filter(({ nextTarget }) => nextTarget).map(({ exercise }) => exercise.id))
  const lifts = useLifts().data
  const tips = liftTips(lifts?.filter((lift) => open.has(lift.exercise.id)) ?? [])
  const before = review.routineHistory.at(-2)
  const changed = exercises.filter(({ comparison }) => comparison.changePercent != null)
  const lifted = exercises.filter(({ comparison }) => comparison.volumeKg > 0)
  const aimed = exercises.flatMap((reviewed) => (reviewed.targetResult ? [{ ...reviewed, target: reviewed.targetResult }] : []))
  const ended = (outcome: TargetOutcome) => aimed.filter(({ target }) => target.outcome === outcome).length
  const rated = exercises.flatMap(({ exercise, sets }) =>
    sets.filter((set) => set.type !== 'WARMUP' && set.rpe != null).map((set) => ({ exercise, set })),
  )
  const history = review.routineHistory
  const chart = (measure: WorkoutMeasure) => <WorkoutChart measure={measure} workouts={history} current={summary.id} />
  const shape = (measure: WorkoutMeasure) => <MiniBars values={workoutShape(history, measure)} />
  return (
    <>
      {tips.length > 0 && <Improve title="What to improve next time" tips={tips} />}
      <Cockpit
        label="This workout in numbers"
        tiles={[
          {
            key: 'lifts',
            label: 'Lifts up on last time',
            value: `${summary.liftsImproved} of ${summary.liftsCompared}`,
            context: summary.records > 0 ? `${summary.records} with a personal record` : undefined,
            shape: shape('lifts'),
            content: (
              <>
                {changed.length > 0 && (
                  <Card title="Lift by lift" help="Change in estimated 1RM against the time before.">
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
                {chart('lifts')}
              </>
            ),
          },
          aimed.length > 0 && {
            key: 'targets',
            label: 'Targets hit',
            value: `${ended('MET')} of ${aimed.length}`,
            context: ended('LIGHTER') > 0 ? `${ended('LIGHTER')} done with less weight` : undefined,
            content: (
              <Card
                title="Target by target"
                help="The targets from before this workout. You hit one with every set at that weight or more, in any order. They follow the rules of today, so for an older workout they can differ from what you saw then."
              >
                <Table
                  caption="Target by target"
                  rows={aimed}
                  rowKey={({ exercise }) => exercise.id}
                  columns={[
                    { header: 'Exercise', cell: ({ exercise }) => <LiftLink exercise={exercise} /> },
                    { header: 'Target', cell: ({ target }) => formatTarget(target) },
                    { header: 'You did', cell: doneForTarget },
                    { header: 'Hit', cell: ({ target }) => (target.outcome === 'MET' ? 'Yes' : 'No') },
                  ]}
                />
              </Card>
            ),
          },
          {
            key: 'volume',
            label: 'Volume',
            value: formatVolume(summary.volumeKg),
            context: before && (
              <>
                <VolumeChange now={summary.volumeKg} before={before.volumeKg} /> against the last{' '}
                {before.routine?.name ?? 'time'}
              </>
            ),
            shape: shape('volume'),
            content: (
              <>
                <Card title="Volume per exercise" help="Weight times reps over all working sets.">
                  <UsualBars
                    rows={lifted.map(({ exercise, comparison }) => ({
                      key: exercise.id,
                      label: <LiftLink exercise={exercise} />,
                      value: comparison.volumeKg,
                      usual: comparison.previousVolumeKg ?? undefined,
                      note: comparison.previousVolumeKg
                        ? formatVolumeChange(comparison.volumeKg - comparison.previousVolumeKg)
                        : '',
                    }))}
                    format={formatVolume}
                    valueLabel="This workout"
                    usualLabel="Time before"
                  />
                </Card>
                {chart('volume')}
              </>
            ),
          },
          {
            key: 'sets',
            label: 'Working sets',
            value: formatWhole(summary.workingSets),
            context: plural(summary.exercises, 'exercise'),
            shape: shape('sets'),
            content: (
              <>
                <Card title="Sets per muscle group" help="Assisting muscles count for half a set.">
                  <UsualBars
                    rows={review.muscles.map(({ muscle, sets }) => ({
                      key: muscle,
                      label: muscleName(muscle),
                      value: sets,
                    }))}
                    format={formatDecimal}
                    valueLabel="Sets"
                  />
                </Card>
                {chart('sets')}
              </>
            ),
          },
          rated.length > 2 && {
            key: 'effort',
            label: 'Average RPE',
            value: summary.averageRpe == null ? '–' : formatDecimal(summary.averageRpe),
            context: `${rated.length} sets with an RPE`,
            content: (
              <ChartCard
                title="Effort through the workout"
                help={`The RPE of every set in the order you did them. ${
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
            ),
          },
          {
            key: 'time',
            label: 'Duration',
            value: formatDuration(summary.minutes),
            context: before && `${formatDuration(before.minutes)} the time before`,
            shape: shape('time'),
            content: history.length > 1 ? chart('time') : <Card>There is no workout like it to compare with yet.</Card>,
          },
        ]}
      />
    </>
  )
}
