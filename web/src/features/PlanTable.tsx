import type { PlannedExercise } from '../api/generated'
import { TrendBadge } from '../components/ui/Badges'
import { type Column, Table } from '../components/ui/Table'
import { addsWeight, formatSets, formatTarget } from '../lib/format'
import { LiftLink } from './LiftLink'

/** A routine as something to take to the gym: what to do and what to aim for. */
export function PlanTable({ exercises, attendance }: { exercises: PlannedExercise[]; attendance?: boolean }) {
  const columns: Column<PlannedExercise>[] = [
    { header: 'Exercise', cell: ({ exercise }) => <LiftLink exercise={exercise} className="inline-block min-w-32 font-medium" /> },
    { header: 'Sets', numeric: true, cell: ({ sets }) => sets },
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
    { header: 'Last time', cell: ({ nextTarget }) => nextTarget && formatSets(nextTarget.lastSets) },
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
