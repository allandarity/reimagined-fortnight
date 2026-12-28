import { useQuery } from '@tanstack/react-query'
import type { BodyWeightSeries, Goal } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { QueryView } from '../components/ui/QueryView'
import { withinRange } from '../lib/dates'
import { StrengthChart } from './StrengthChart'
import { useOwnWeights } from './WeightDue'
import { WeightChart } from './WeightChart'

/** The chart a goal belongs to, the same as on the page of the exercise or on Weight. */
export function GoalChart({ goal }: { goal: Goal }) {
  return goal.exercise ? <LiftGoal id={goal.exercise.id} /> : <WeightGoal />
}

function LiftGoal({ id }: { id: string }) {
  const detail = useQuery(getExerciseOptions({ path: { id }, query: { person: undefined } }))
  return (
    <QueryView query={detail}>
      {(all) => (
        <StrengthChart detail={all} sessions={withinRange(all.sessions, (session) => session.startedAt.slice(0, 10), '6m')} />
      )}
    </QueryView>
  )
}

function WeightGoal() {
  return (
    <QueryView query={useOwnWeights()}>
      {(series: BodyWeightSeries) => <WeightChart entries={withinRange(series.entries, (entry) => entry.date, '6m')} />}
    </QueryView>
  )
}
