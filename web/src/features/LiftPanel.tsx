import { useQuery } from '@tanstack/react-query'
import type { LiftStatus } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { TrendBadge } from '../components/ui/Badges'
import { Choice } from '../components/ui/Choice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { type Range, ranges } from '../lib/dates'
import { muscleName } from '../lib/format'
import { usePerson } from '../lib/person'
import { SettingsButton } from './ExerciseSettings'
import { Improve, liftTip } from './Improve'
import { LiftNumbers } from './LiftNumbers'
import { NextTargetLine } from './NextTargetLine'

interface Props {
  lift: LiftStatus
  range: Range
  onRange: (range: Range) => void
}

/** A lift beside the list it was picked from. It has all its own page has, so there is nowhere else to look. */
export function LiftPanel({ lift, range, onRange }: Props) {
  const { exercise, nextTarget } = lift
  const detail = useQuery(getExerciseOptions({ path: { id: exercise.id }, query: { person: usePerson() } }))
  return (
    <>
      <PageHeader
        level={2}
        title={exercise.name}
        note={
          <span className="flex flex-wrap items-center gap-x-4">
            {muscleName(exercise.primaryMuscle)}
            <TrendBadge trend={lift.trend} changePercent={lift.changePercent} />
          </span>
        }
        actions={
          <>
            <Choice label="Period" options={ranges} value={range} onChange={onRange} />
            {detail.data && <SettingsButton exercise={detail.data.exercise} />}
          </>
        }
      />
      {(nextTarget || lift.advice) && (
        // As high as each other, whichever has more to say
        <div className="@container">
          <div className="flex flex-col gap-4 @lg:flex-row @lg:*:flex-1">
            {nextTarget && <NextTargetLine target={nextTarget} />}
            {lift.advice && <Improve tips={liftTip(lift)} />}
          </div>
        </div>
      )}
      <QueryView query={detail}>{(all) => <LiftNumbers detail={all} range={range} />}</QueryView>
    </>
  )
}
