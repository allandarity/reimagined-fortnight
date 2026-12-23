import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { LoggedSet, ReviewedExercise } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Legend } from '../components/charts/parts'
import { SetsCompare, setsCompareLegend } from '../components/charts/SetsCompare'
import { buttonLook } from '../components/ui/Button'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatEstimate, formatSet, formatSets } from '../lib/format'
import { usePerson } from '../lib/person'
import { ExerciseReview } from './ExerciseReview'

const RECENT = 12
const working = (sets: LoggedSet[]) => sets.filter((set) => set.type !== 'WARMUP')

/** One exercise of one workout: its sets, those of the time before, and where it sits in the recent run. */
export function ExerciseInWorkout({ reviewed, workoutId }: { reviewed: ReviewedExercise; workoutId: string }) {
  const { exercise } = reviewed
  const detail = useQuery(getExerciseOptions({ path: { id: exercise.id }, query: { person: usePerson() } }))
  const sessions = detail.data?.sessions ?? []
  const index = sessions.findIndex((session) => session.workoutId === workoutId)
  const before = working(sessions[index - 1]?.sets ?? [])
  const now = working(reviewed.sets)
  const run = sessions.slice(Math.max(0, index + 1 - RECENT), index + 1).filter((session) => session.e1rmKg != null)
  const weighted = [...now, ...before].some((set) => set.weightKg)
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <ExerciseReview reviewed={reviewed} />
      {weighted && index >= 0 && (
        <ChartCard
          title="Set by set"
          note="Height is the weight, the number on top is the reps."
          legend={<Legend items={before.length > 0 ? setsCompareLegend : setsCompareLegend.slice(0, 1)} />}
          rows={Array.from({ length: Math.max(now.length, before.length) }, (_, set) => set)}
          rowKey={String}
          columns={[
            { header: 'Set', cell: (set) => set + 1 },
            { header: 'Time before', numeric: true, cell: (set) => before[set] && formatSet(before[set]) },
            { header: 'This time', numeric: true, cell: (set) => now[set] && formatSet(now[set]) },
          ]}
        >
          <SetsCompare now={now} before={before} />
        </ChartCard>
      )}
      {run.length > 1 && (
        <ChartCard
          title="Estimated 1RM up to this workout"
          rows={run.toReversed()}
          rowKey={(session) => session.workoutId}
          columns={[
            { header: 'Date', cell: (session) => formatDay(session.startedAt) },
            { header: 'Sets', cell: (session) => formatSets(session.sets) },
            { header: 'Est. 1RM', numeric: true, cell: (session) => formatEstimate(session.e1rmKg!) },
          ]}
        >
          <Columns
            height={180}
            highlight={workoutId}
            valueLabel="estimated 1RM"
            format={formatEstimate}
            points={run.map((session) => ({
              key: session.workoutId,
              label: formatShortDay(session.startedAt),
              title: formatDay(session.startedAt),
              value: session.e1rmKg!,
              details: [{ label: 'sets', value: formatSets(session.sets) }],
            }))}
          />
        </ChartCard>
      )}
      <Link to="/exercises/$id" params={{ id: exercise.id }} className={`self-start ${buttonLook()}`}>
        All about {exercise.name}
      </Link>
    </div>
  )
}
