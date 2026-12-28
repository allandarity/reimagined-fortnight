import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ExerciseDetail } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { TrendBadge } from '../components/ui/Badges'
import { Choice } from '../components/ui/Choice'
import { WithRail } from '../components/ui/Cockpit'
import { Crumbs } from '../components/ui/Crumbs'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { SettingsButton } from '../features/ExerciseSettings'
import { GoalsHere } from '../features/GoalCards'
import { useGoalVersion } from '../features/GoalVersions'
import { LiftNumbers } from '../features/LiftNumbers'
import { NextTargetLine } from '../features/NextTargetLine'
import { type Range, ranges } from '../lib/dates'
import { muscleName } from '../lib/format'
import { usePerson } from '../lib/person'

interface Props {
  id: string
  range: Range
  onRange: (range: Range) => void
}

export function ExercisePage({ id, range, onRange }: Props) {
  const exercise = useQuery(getExerciseOptions({ path: { id }, query: { person: usePerson() } }))
  return <QueryView query={exercise}>{(detail) => <Lift detail={detail} range={range} onRange={onRange} />}</QueryView>
}

function Lift({ detail, range, onRange }: { detail: ExerciseDetail } & Omit<Props, 'id'>) {
  const { exercise, status } = detail
  const [version] = useGoalVersion()
  return (
    <>
      <div className="flex flex-col gap-1">
        <Crumbs>
          <Link to="/exercises">Exercises</Link>
          {exercise.name}
        </Crumbs>
        <PageHeader
          title={exercise.name}
          note={
            <span className="flex flex-wrap items-center gap-x-4">
              {[exercise.primaryMuscle, ...exercise.secondaryMuscles].map(muscleName).join(', ')}
              {status && <TrendBadge trend={status.trend} changePercent={status.changePercent} />}
            </span>
          }
          actions={
            <>
              <Choice label="Period" options={ranges} value={range} onChange={onRange} />
              <SettingsButton exercise={exercise} />
            </>
          }
        />
      </div>
      <WithRail
        rail={
          <>
            {status?.nextTarget && <NextTargetLine target={status.nextTarget} />}
            {version === 'charts' && exercise.heaviestKg != null && <GoalsHere subject={exercise.id} />}
          </>
        }
      >
        <LiftNumbers detail={detail} range={range} />
      </WithRail>
    </>
  )
}
