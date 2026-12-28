import { useQuery } from '@tanstack/react-query'
import type { BodyWeightSeries } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { QueryView } from '../components/ui/QueryView'
import { withinRange } from '../lib/dates'
import { usePerson } from '../lib/person'
import { StrengthChart } from './StrengthChart'
import { useOwnWeights } from './WeightDue'
import { WeightChart } from './WeightChart'

/** The chart the goals of a lift or of body weight belong to, the same as on the page of the exercise or on Weight. */
export function GoalChart({ exercise }: { exercise?: string }) {
  return exercise ? <LiftGoal id={exercise} /> : <WeightGoal />
}

function LiftGoal({ id }: { id: string }) {
  const detail = useQuery(getExerciseOptions({ path: { id }, query: { person: usePerson() } }))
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
