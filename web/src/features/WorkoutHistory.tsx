import { Link, useNavigate } from '@tanstack/react-router'
import type { WorkoutSummary } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole } from '../lib/format'

const measures = {
  volume: { title: 'Volume', label: 'volume', of: (workout: WorkoutSummary) => workout.volumeKg, format: formatVolume },
  sets: { title: 'Working sets', label: 'sets', of: (workout: WorkoutSummary) => workout.workingSets, format: formatWhole },
  time: { title: 'Duration', label: 'duration', of: (workout: WorkoutSummary) => workout.minutes, format: formatDuration },
  lifts: {
    title: 'Lifts that beat last time',
    label: 'of the lifts',
    of: (workout: WorkoutSummary) => (workout.liftsCompared ? (workout.liftsImproved / workout.liftsCompared) * 100 : 0),
    format: (value: number) => `${formatWhole(value)}%`,
  },
}
export type WorkoutMeasure = keyof typeof measures

export const workoutShape = (workouts: WorkoutSummary[], measure: WorkoutMeasure) => workouts.map(measures[measure].of)

interface Props {
  measure: WorkoutMeasure
  workouts: WorkoutSummary[]
  /** The one on screen. */
  current?: string
}

/** One measure of the same workout over time. A column leads to the workout it stands for. */
export function WorkoutChart({ measure, workouts, current }: Props) {
  const navigate = useNavigate()
  const { title, label, of, format } = measures[measure]
  if (workouts.length < 2) return null
  return (
    <ChartCard
      title={`${title}, the last ${workouts.length} times`}
      help="Pick a column to open that workout."
      rows={workouts.toReversed()}
      rowKey={(workout) => workout.id}
      columns={[
        {
          header: 'Workout',
          cell: (workout) => (
            <Link to="/workouts/$id" params={{ id: workout.id }} className="hover:underline">
              {formatDay(workout.startedAt)}
            </Link>
          ),
        },
        { header: title, numeric: true, cell: (workout) => format(of(workout)) },
      ]}
    >
      <Columns
        height={200}
        highlight={current}
        valueLabel={label}
        format={format}
        onPick={(id) => navigate({ to: '/workouts/$id', params: { id } })}
        points={workouts.map((workout) => ({
          key: workout.id,
          label: formatShortDay(workout.startedAt),
          title: formatDay(workout.startedAt),
          value: of(workout),
        }))}
      />
    </ChartCard>
  )
}
