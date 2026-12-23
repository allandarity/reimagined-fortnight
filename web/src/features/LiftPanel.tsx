import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { LiftStatus } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { TrendBadge } from '../components/ui/Badges'
import { buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { QueryView } from '../components/ui/QueryView'
import { withinRange } from '../lib/dates'
import { formatDecimal, formatVolume, muscleName } from '../lib/format'
import { usePerson } from '../lib/person'
import { Improve, liftTip } from './Improve'
import { LiftLink } from './LiftLink'
import { NextTargetLine } from './NextTargetLine'
import { StrengthChart } from './StrengthChart'
import { VolumeChange } from './VolumeAgainst'

/** A lift beside the list it was picked from: how it goes and what to do next. Its own page has the rest. */
export function LiftPanel({ lift }: { lift: LiftStatus }) {
  const { exercise, volume, nextTarget } = lift
  const detail = useQuery(getExerciseOptions({ path: { id: exercise.id }, query: { person: usePerson() } }))
  return (
    <>
      <Card
        title={<LiftLink exercise={exercise} className="text-xl font-bold" />}
        note={muscleName(exercise.primaryMuscle)}
        actions={
          <Link to="/exercises/$id" params={{ id: exercise.id }} className={buttonLook()}>
            Everything about it
          </Link>
        }
      >
        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-muted">Strength</dt>
            <dd>
              <TrendBadge trend={lift.trend} changePercent={lift.changePercent} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Volume a week</dt>
            <dd className="tabular-nums">
              <span className="font-medium">{formatVolume(volume.recentKg)}</span>{' '}
              <span className="text-muted">
                <VolumeChange now={volume.recentKg} before={volume.beforeKg} />
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Sets a week</dt>
            <dd className="font-medium tabular-nums">{formatDecimal(volume.recentSets)}</dd>
          </div>
        </dl>
      </Card>
      {(nextTarget || lift.advice) && (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {nextTarget && <NextTargetLine target={nextTarget} />}
          {lift.advice && <Improve tips={liftTip(lift)} />}
        </div>
      )}
      <QueryView query={detail}>
        {(all) => <StrengthChart detail={all} sessions={withinRange(all.sessions, (each) => each.startedAt.slice(0, 10), '1y')} />}
      </QueryView>
    </>
  )
}
