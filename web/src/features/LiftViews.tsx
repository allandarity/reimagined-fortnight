import { useNavigate } from '@tanstack/react-router'
import type { LiftStatus, MuscleHistory, Trend } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { LiftMap } from '../components/charts/LiftMap'
import { Legend } from '../components/charts/parts'
import { Sparkline } from '../components/charts/Sparkline'
import { TrendBadge, trendLabel } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Table } from '../components/ui/Table'
import { addsWeight, formatDecimal, formatEstimate, formatPercent, formatTarget, formatWhole, muscleName } from '../lib/format'
import { isPlenty, isShort, shortAdvice } from './Improve'
import { LiftLink } from './LiftLink'

const ofBest = (lift: LiftStatus) =>
  lift.currentE1rmKg == null || !lift.bestE1rmKg ? null : Math.min(100, (lift.currentE1rmKg / lift.bestE1rmKg) * 100)

/** Lifts under the muscle they train, so too few sets and a stuck lift are seen together. */
export function LiftsByMuscle({ lifts, history }: { lifts: LiftStatus[]; history: MuscleHistory }) {
  const groups = [...Map.groupBy(lifts, (lift) => lift.exercise.primaryMuscle)].map(([muscle, inGroup]) => ({
    muscle,
    lifts: inGroup,
    row: history.rows.find((row) => row.muscle === muscle),
  }))
  const setsOf = new Map(
    history.rows.flatMap((row) =>
      row.exercises.filter(({ exercise }) => exercise.primaryMuscle === row.muscle).map((each) => [each.exercise.id, each.sets]),
    ),
  )
  const order = history.rows.map((row) => row.muscle)
  // Anything that isn't a muscle, like cardio, has no row and goes last
  const place = (muscle: (typeof order)[number]) => (order.includes(muscle) ? order.indexOf(muscle) : order.length)
  groups.sort((a, b) => place(a.muscle) - place(b.muscle))
  return (
    <div className="flex flex-col gap-6">
      {groups.map(({ muscle, lifts: inGroup, row }) => {
        const climbing = inGroup.filter((lift) => lift.trend === 'CLIMBING').length
        return (
          <Card
            key={muscle}
            title={muscleName(muscle)}
            note={
              <>
                {row && (
                  <>
                    {formatDecimal(row.recentSets)} sets a week
                    {isShort(row, history.setTarget) && <span className="font-medium text-ink">, below {history.setTarget.min}</span>}
                    {isPlenty(row, history.setTarget) && <span className="font-medium text-ink">, above {history.setTarget.max}</span>}
                    .{' '}
                  </>
                )}
                {climbing} of {inGroup.length} climbing.
              </>
            }
          >
            <Table
              caption={`Lifts for ${muscleName(muscle).toLowerCase()}`}
              rows={inGroup}
              rowKey={(lift) => lift.exercise.id}
              columns={[
                {
                  header: 'Exercise',
                  cell: (lift) => (
                    <span className="block min-w-44 lg:w-72">
                      <LiftLink exercise={lift.exercise} className="font-medium" />
                      {lift.advice && <span className="block text-muted">{shortAdvice(lift)}</span>}
                    </span>
                  ),
                },
                { header: 'Last 12 sessions', cell: (lift) => <Sparkline values={lift.recent} /> },
                { header: 'Trend', cell: (lift) => <TrendBadge trend={lift.trend} changePercent={lift.changePercent} /> },
                {
                  header: 'Est. 1RM',
                  numeric: true,
                  cell: (lift) => (lift.currentE1rmKg == null ? '–' : formatEstimate(lift.currentE1rmKg)),
                },
                {
                  header: 'Of your best',
                  numeric: true,
                  cell: (lift) => {
                    const share = ofBest(lift)
                    return share == null ? '–' : `${formatWhole(share)}%`
                  },
                },
                {
                  header: 'Sets a week',
                  numeric: true,
                  cell: (lift) => (row ? formatDecimal(setsOf.get(lift.exercise.id) ?? 0) : '–'),
                },
                {
                  header: 'Next',
                  cell: ({ nextTarget }) =>
                    nextTarget && (
                      <>
                        <strong className="font-semibold">{formatTarget(nextTarget)}</strong>
                        {addsWeight(nextTarget.reason) && <span className="block text-muted">more weight</span>}
                      </>
                    ),
                },
              ]}
            />
          </Card>
        )
      })}
    </div>
  )
}

const colors: Record<Trend, string> = {
  CLIMBING: 'var(--accent)',
  HOLDING: 'var(--level)',
  SLIPPING: 'var(--down)',
  NEW: 'var(--level)',
}
/** The same margin the trend is judged by. */
const NOISE_PERCENT = 2.5

export function LiftsOnAMap({ lifts }: { lifts: LiftStatus[] }) {
  const navigate = useNavigate()
  const placed = lifts.flatMap((lift) => {
    const share = ofBest(lift)
    return share == null || lift.changePercent == null ? [] : [{ lift, share, change: lift.changePercent }]
  })
  const left = lifts.length - placed.length
  return (
    <ChartCard
      title="Every lift at once"
      note={`Right is climbing, up is close to your best ever. Bigger dots are lifts you do more often. Pick one to open it.${
        left > 0 ? ` ${left} too new to place.` : ''
      }`}
      legend={
        <Legend
          items={(['CLIMBING', 'HOLDING', 'SLIPPING'] as const).map((trend) => ({
            label: `${trendLabel(trend)} (${placed.filter(({ lift }) => lift.trend === trend).length})`,
            color: colors[trend],
            mark: 'dot',
          }))}
        />
      }
      rows={placed.toSorted((a, b) => a.change - b.change)}
      rowKey={({ lift }) => lift.exercise.id}
      columns={[
        { header: 'Exercise', cell: ({ lift }) => <LiftLink exercise={lift.exercise} className="font-medium" /> },
        { header: 'Change', numeric: true, cell: ({ change }) => formatPercent(change) },
        { header: 'Of your best', numeric: true, cell: ({ share }) => `${formatWhole(share)}%` },
        { header: 'Sessions', numeric: true, cell: ({ lift }) => lift.sessions },
      ]}
    >
      <LiftMap
        noise={NOISE_PERCENT}
        onPick={(id) => navigate({ to: '/exercises/$id', params: { id } })}
        lifts={placed.map(({ lift, share, change }) => ({
          key: lift.exercise.id,
          name: lift.exercise.name,
          change,
          ofBest: share,
          sessions: lift.sessions,
          color: colors[lift.trend],
          details: [
            { label: 'lately', value: formatPercent(change) },
            { label: 'of your best', value: `${formatWhole(share)}%` },
            { label: 'sessions', value: lift.sessions },
            ...(lift.advice ? [{ label: '', value: shortAdvice(lift) }] : []),
          ],
        }))}
      />
    </ChartCard>
  )
}
