import type { PlannedExercise } from '../api/generated'
import { TrendBadge } from '../components/ui/Badges'
import { type Column, Table } from '../components/ui/Table'
import { formatShortDay } from '../lib/dates'
import { addsWeight, formatSetChange, formatSets, formatTarget } from '../lib/format'
import { LiftLink } from './LiftLink'
import { VolumeAgainst } from './VolumeAgainst'

interface Props {
  exercises: PlannedExercise[]
  /** Sets to add or take away, by exercise. */
  changes?: Map<string, number>
  attendance?: boolean
}

/** A routine as something to take to the gym: what to do and what to aim for. */
export function PlanTable({ exercises, changes, attendance }: Props) {
  const columns: Column<PlannedExercise>[] = [
    { header: 'Exercise', cell: ({ exercise }) => <LiftLink exercise={exercise} className="inline-block min-w-32 font-medium" /> },
    {
      header: 'Sets',
      numeric: true,
      cell: ({ exercise, sets }) => {
        const change = changes?.get(exercise.id)
        return change ? `${sets + change} (${formatSetChange(change)})` : sets
      },
    },
    {
      header: 'Aim for',
      cell: ({ nextTarget }) =>
        nextTarget && (
          <>
            <strong className="font-semibold">{formatTarget(nextTarget)}</strong>
            {addsWeight(nextTarget.reason) && <span className="block text-muted">more weight</span>}
          </>
        ),
    },
    {
      header: 'Last time',
      cell: ({ nextTarget: target }) =>
        target && (
          <>
            {formatSets(target.lastSets)}
            {target.skippedLightDay && (
              <span className="block text-muted">on {formatShortDay(target.basedOn)}, before a light day</span>
            )}
          </>
        ),
    },
    {
      header: 'Volume last time',
      numeric: true,
      cell: ({ volume }) => volume && <VolumeAgainst now={volume.lastSessionKg} before={volume.sessionBeforeKg} />,
    },
    { header: 'Trend', cell: ({ trend, changePercent }) => trend && <TrendBadge trend={trend} changePercent={changePercent} /> },
  ]
  if (attendance) {
    columns.push({
      header: 'Done',
      numeric: true,
      cell: ({ timesDone, timesPossible }) => !!timesPossible && `${timesDone} of last ${timesPossible}`,
    })
  }
  return <Table caption="What to do" rows={exercises} rowKey={({ exercise }) => exercise.id} columns={columns} />
}
