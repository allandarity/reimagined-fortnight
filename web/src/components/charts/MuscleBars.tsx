import type { MuscleWeek, SetTarget } from '../../api/generated'
import { formatDecimal, muscleName } from '../../lib/format'
import { UsualBars } from './UsualBars'

/** Sets per muscle against the range to aim for, with a tick at what is usual. */
export function MuscleBars({ rows, target }: { rows: MuscleWeek[]; target: SetTarget }) {
  return (
    <UsualBars
      rows={rows.map((row) => ({
        key: row.muscle,
        label: muscleName(row.muscle),
        value: row.sets,
        usual: row.typicalSets,
      }))}
      format={formatDecimal}
      valueLabel="This week"
      usualLabel="Mean of the four weeks before"
      target={{ ...target, label: `${target.min}–${target.max} sets` }}
    />
  )
}
