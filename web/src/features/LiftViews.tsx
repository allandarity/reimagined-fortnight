import { useNavigate } from '@tanstack/react-router'
import { ArrowDown } from 'lucide-react'
import { useState } from 'react'
import type { LiftStatus, MuscleGroup, MuscleHistory, MuscleHistoryRow, Trend } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { LiftMap, type MapCorners, type MapScale, percentScale, shareScale } from '../components/charts/LiftMap'
import { Legend } from '../components/charts/parts'
import { Sparkline } from '../components/charts/Sparkline'
import { TrendBadge, trendLabel } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Table } from '../components/ui/Table'
import {
  addsWeight,
  formatDecimal,
  formatEstimate,
  formatPercent,
  formatTarget,
  formatVolume,
  formatWhole,
  muscleName,
} from '../lib/format'
import { sum } from '../lib/stats'
import { isPlenty, isShort, shortAdvice } from './Improve'
import { LiftLink } from './LiftLink'
import { VolumeAgainst, VolumeChange } from './VolumeAgainst'

const colors: Record<Trend, string> = {
  CLIMBING: 'var(--accent)',
  HOLDING: 'var(--level)',
  SLIPPING: 'var(--down)',
  NEW: 'var(--line)',
}
const trends = Object.keys(colors) as Trend[]

const count = (lifts: LiftStatus[], trend: Trend) => lifts.filter((lift) => lift.trend === trend).length

/** Null unless every lift goes far enough back, as a new lift would look like more volume. */
function volumeOf(lifts: LiftStatus[]) {
  return {
    now: sum(lifts.map(({ volume }) => volume.recentKg)),
    before: lifts.every(({ volume }) => volume.beforeKg != null) ? sum(lifts.map(({ volume }) => volume.beforeKg!)) : null,
  }
}

interface Group {
  muscle: MuscleGroup
  lifts: LiftStatus[]
  row?: MuscleHistoryRow
}

/** Lifts under the muscle they train, in the order the muscles always have. */
export function byMuscle(lifts: LiftStatus[], history: MuscleHistory): Group[] {
  const order = history.rows.map((row) => row.muscle)
  // Anything that isn't a muscle, like cardio, has no row and goes last
  const place = (muscle: MuscleGroup) => (order.includes(muscle) ? order.indexOf(muscle) : order.length)
  return [...Map.groupBy(lifts, (lift) => lift.exercise.primaryMuscle)]
    .map(([muscle, inGroup]) => ({ muscle, lifts: inGroup, row: history.rows.find((row) => row.muscle === muscle) }))
    .sort((a, b) => place(a.muscle) - place(b.muscle))
}

/** Every muscle with how its lifts are doing, to pick one. The bar shows where it is worth looking. */
export function MuscleList({
  groups,
  history,
  picked,
  onPick,
}: {
  groups: Group[]
  history: MuscleHistory
  picked?: MuscleGroup
  onPick: (muscle?: MuscleGroup) => void
}) {
  const all = groups.flatMap((group) => group.lifts)
  return (
    <nav aria-label="Muscles" className="min-w-0">
      <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-1">
        {[{ muscle: undefined, lifts: all, row: undefined }, ...groups].map(({ muscle, lifts, row }) => (
          <li key={muscle ?? 'all'} className="shrink-0">
            <button
              type="button"
              aria-pressed={muscle === picked}
              onClick={() => onPick(muscle)}
              className="flex w-44 flex-col gap-1.5 rounded-md border border-line bg-card px-3 py-2 text-left text-sm hover:border-muted aria-pressed:border-accent aria-pressed:ring-1 aria-pressed:ring-accent lg:w-full"
            >
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="truncate font-medium">{muscle ? muscleName(muscle) : 'All muscles'}</span>
                {row ? (
                  <span className="shrink-0 text-muted tabular-nums">
                    {isShort(row, history.setTarget) && (
                      <ArrowDown aria-label="too few" className="mr-0.5 inline size-3.5 text-down" />
                    )}
                    {formatDecimal(row.recentSets)} sets
                  </span>
                ) : (
                  <span className="shrink-0 text-muted tabular-nums">{lifts.length} lifts</span>
                )}
              </span>
              <span
                role="img"
                aria-label={trends.map((trend) => `${count(lifts, trend)} ${trendLabel(trend).toLowerCase()}`).join(', ')}
                className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full"
              >
                {trends
                  .filter((trend) => count(lifts, trend) > 0)
                  .map((trend) => (
                    <span key={trend} style={{ flexGrow: count(lifts, trend), background: colors[trend] }} />
                  ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function LiftsByMuscle({ groups, history }: { groups: Group[]; history: MuscleHistory }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {groups.map((group) => (
        <MuscleCard key={group.muscle} group={group} history={history} />
      ))}
    </div>
  )
}

function MuscleCard({ group: { muscle, lifts, row }, history }: { group: Group; history: MuscleHistory }) {
  const volume = volumeOf(lifts)
  return (
    <Card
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
          {count(lifts, 'CLIMBING')} of {lifts.length} climbing. {formatVolume(volume.now)} a week
          {volume.before ? (
            <>
              , <VolumeChange now={volume.now} before={volume.before} /> against the four weeks before
            </>
          ) : null}
          .
        </>
      }
    >
      <Table
        caption={`Lifts for ${muscleName(muscle).toLowerCase()}`}
        rows={lifts}
        rowKey={(lift) => lift.exercise.id}
        columns={[
          {
            header: 'Exercise',
            cell: (lift) => (
              <span className="block min-w-32 lg:w-60">
                <LiftLink exercise={lift.exercise} className="font-medium" />
                <span className="block sm:hidden">
                  <TrendBadge trend={lift.trend} changePercent={lift.changePercent} />
                </span>
                {lift.advice && <span className="block text-muted">{shortAdvice(lift)}</span>}
              </span>
            ),
          },
          {
            header: 'Strength',
            wide: true,
            cell: (lift) => (
              <span className="flex flex-col">
                <TrendBadge trend={lift.trend} changePercent={lift.changePercent} />
                <span className="flex items-center gap-2 text-muted">
                  <Sparkline values={lift.recent} />
                  {lift.currentE1rmKg != null && <span className="tabular-nums">{formatEstimate(lift.currentE1rmKg)}</span>}
                </span>
              </span>
            ),
          },
          {
            header: 'Volume a week',
            numeric: true,
            cell: ({ volume }) => <VolumeAgainst now={volume.recentKg} before={volume.beforeKg} />,
          },
          { header: 'Sets a week', numeric: true, wide: true, cell: ({ volume }) => formatDecimal(volume.recentSets) },
          {
            header: 'Next',
            wide: true,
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
}

/** The same margin the trend is judged by. */
const NOISE_PERCENT = 2.5
const MOST_VOLUME_CHANGE = 60

const ofBest = (lift: LiftStatus) =>
  lift.currentE1rmKg == null || !lift.bestE1rmKg ? null : Math.min(100, (lift.currentE1rmKg / lift.bestE1rmKg) * 100)

const measures = [
  { value: 'volume', label: 'Volume' },
  { value: 'best', label: 'Your best' },
] as const
type Measure = (typeof measures)[number]['value']

interface MapView {
  of: (lift: LiftStatus) => number | null
  note: string
  header: string
  scale: (values: number[]) => MapScale
  corners: MapCorners
  missing: string
}

const maps: Record<Measure, MapView> = {
  volume: {
    of: ({ volume }) => volume.changePercent ?? null,
    note: 'Right is getting stronger, up is more volume than in the four weeks before. Weaker with less volume: do more again. Weaker with more volume: do less for a while.',
    header: 'Volume',
    scale: () => percentScale(MOST_VOLUME_CHANGE),
    corners: {
      topLeft: 'More volume, weaker',
      topRight: 'More volume, stronger',
      bottomLeft: 'Less volume, weaker',
      bottomRight: 'Less volume, stronger',
    },
    missing: 'not done in both periods',
  },
  best: {
    of: ofBest,
    note: 'Right is getting stronger, up is close to your best ever.',
    header: 'Of your best',
    scale: (values) => shareScale(values),
    corners: {
      topLeft: 'Near your best, slipping',
      topRight: 'Near your best, climbing',
      bottomLeft: 'Lost ground, still slipping',
      bottomRight: 'Coming back',
    },
    missing: 'too new to place',
  },
}

export function LiftsOnAMap({ lifts }: { lifts: LiftStatus[] }) {
  const navigate = useNavigate()
  const [measure, setMeasure] = useState<Measure>('volume')
  const map = maps[measure]
  const placed = lifts.flatMap((lift) => {
    const y = map.of(lift)
    return y == null || lift.changePercent == null ? [] : [{ lift, y, change: lift.changePercent }]
  })
  const left = lifts.length - placed.length
  const format = measure === 'volume' ? formatPercent : (value: number) => `${formatWhole(value)}%`
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <span className="flex flex-wrap items-center gap-3 text-sm text-muted">
        Strength against
        <Choice label="Strength against" options={measures} value={measure} onChange={setMeasure} />
      </span>
      <ChartCard
        title="Every lift at once"
        note={`${map.note} Bigger dots are lifts you do more often. Pick one to open it.${left > 0 ? ` ${left} ${map.missing}.` : ''}`}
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
          { header: 'Strength', numeric: true, cell: ({ change }) => formatPercent(change) },
          { header: map.header, numeric: true, cell: ({ y }) => format(y) },
          { header: 'Volume a week', numeric: true, cell: ({ lift }) => formatVolume(lift.volume.recentKg) },
        ]}
      >
        <LiftMap
          noise={NOISE_PERCENT}
          scale={map.scale(placed.map(({ y }) => y))}
          corners={map.corners}
          onPick={(id) => navigate({ to: '/exercises/$id', params: { id } })}
          lifts={placed.map(({ lift, y, change }) => ({
            key: lift.exercise.id,
            name: lift.exercise.name,
            x: change,
            y,
            sessions: lift.sessions,
            color: colors[lift.trend],
            details: [
              { label: 'strength', value: formatPercent(change) },
              {
                label: 'a week',
                value: (
                  <>
                    {formatVolume(lift.volume.recentKg)} <VolumeChange now={lift.volume.recentKg} before={lift.volume.beforeKg} />
                  </>
                ),
              },
              ...(measure === 'best' ? [{ label: 'of your best', value: format(y) }] : []),
              ...(lift.advice ? [{ label: '', value: shortAdvice(lift) }] : []),
            ],
          }))}
        />
      </ChartCard>
    </div>
  )
}
