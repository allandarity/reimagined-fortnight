import { Link, useNavigate } from '@tanstack/react-router'
import type { WorkoutSummary } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole } from '../lib/format'

const measures = [
  { title: 'Volume', label: 'volume', of: (workout: WorkoutSummary) => workout.volumeKg, format: formatVolume },
  { title: 'Working sets', label: 'sets', of: (workout: WorkoutSummary) => workout.workingSets, format: formatWhole },
  { title: 'Duration', label: 'duration', of: (workout: WorkoutSummary) => workout.minutes, format: formatDuration },
  {
    title: 'Lifts that beat last time',
    label: 'of the lifts',
    of: (workout: WorkoutSummary) =>
      workout.liftsCompared ? (workout.liftsImproved / workout.liftsCompared) * 100 : 0,
    format: (value: number) => `${formatWhole(value)}%`,
  },
]

/** The same workout over time. A column leads to the workout it stands for. */
export function WorkoutHistory({ workouts, current }: { workouts: WorkoutSummary[]; current?: string }) {
  const navigate = useNavigate()
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {measures.map(({ title, label, of, format }) => (
        <ChartCard
          key={title}
          title={title}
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
            height={160}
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
      ))}
    </div>
  )
}
