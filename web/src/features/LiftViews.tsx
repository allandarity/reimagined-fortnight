import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowDown } from 'lucide-react'
import { useState } from 'react'
import type { LiftStatus, MuscleGroup, MuscleHistory, MuscleHistoryRow, Trend } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { LiftMap, type MapCorners, type MapScale, percentScale, shareScale } from '../components/charts/LiftMap'
import { Legend } from '../components/charts/parts'
import { Sparkline } from '../components/charts/Sparkline'
import { TrendBadge, trendLabel, TrendMark } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Table } from '../components/ui/Table'
import {
  formatDecimal,
  formatEstimate,
  formatPercent,
  formatTarget,
  formatVolume,
  formatWhole,
  muscleName,
  plural,
  targetHint,
} from '../lib/format'
import { sum } from '../lib/stats'
import { isPlenty, isShort } from './Improve'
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
      <ul className="flex gap-2 overflow-x-auto p-0.5">
        {[{ muscle: undefined, lifts: all, row: undefined }, ...groups].map(({ muscle, lifts, row }) => (
          <li key={muscle ?? 'all'} className="shrink-0">
            <button
              type="button"
              aria-pressed={muscle === picked}
              onClick={() => onPick(muscle)}
              className="flex w-44 flex-col gap-1.5 rounded-xl bg-card px-3 py-2 text-left text-sm ring-line hover:ring-1 aria-pressed:ring-2 aria-pressed:ring-accent"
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
                  <span className="shrink-0 text-muted tabular-nums">{plural(lifts.length, 'lift')}</span>
                )}
              </span>
              <TrendBar lifts={lifts} />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

interface LiftListProps {
  groups: Group[]
  history: MuscleHistory
  /** A lift or a muscle. */
  picked?: string
  /** Without it a lift opens its own page, for when there is no room beside the list. */
  onLift?: (id: string) => void
  onMuscle?: (muscle?: MuscleGroup) => void
}

const row =
  'flex w-full flex-col rounded-lg px-3 py-1.5 text-left text-sm hover:bg-well aria-pressed:picked'

/** Every lift under its muscle, small enough to see many at once. */
export function LiftList({ groups, history, picked, onLift, onMuscle }: LiftListProps) {
  return (
    <div className="flex flex-col gap-2">
      {onMuscle && (
        <button type="button" aria-pressed={!picked} onClick={() => onMuscle()} className={`${row} font-semibold`}>
          All muscles
        </button>
      )}
      {groups.map(({ muscle, lifts, row: sets }) => {
        const heading = (
          <span className="flex w-full items-baseline justify-between gap-2 [font-stretch:100%]">
            <span className="font-semibold">{muscleName(muscle)}</span>
            {sets && (
              <span className="font-normal text-muted tabular-nums">
                {isShort(sets, history.setTarget) && (
                  <ArrowDown aria-label="too few" className="mr-0.5 inline size-3.5 text-down" />
                )}
                {formatDecimal(sets.recentSets)} sets a week
              </span>
            )}
          </span>
        )
        return (
          <section key={muscle}>
            {/* Stays in view while its lifts scroll by */}
            <h2 className="bg-card lg:sticky lg:-top-2 lg:z-1 lg:pt-1">
              {onMuscle ? (
                <button type="button" aria-pressed={picked === muscle} onClick={() => onMuscle(muscle)} className={row}>
                  {heading}
                </button>
              ) : (
                <span className="flex px-3 py-1.5 text-sm">{heading}</span>
              )}
            </h2>
            <ul aria-label={`Lifts for ${muscleName(muscle).toLowerCase()}`}>
              {lifts.map((lift) => (
                <li key={lift.exercise.id}>
                  {onLift ? (
                    <button
                      type="button"
                      aria-pressed={picked === lift.exercise.id}
                      onClick={() => onLift(lift.exercise.id)}
                      className={row}
                    >
                      <LiftLine lift={lift} />
                    </button>
                  ) : (
                    <Link to="/exercises/$id" params={{ id: lift.exercise.id }} className={row}>
                      <LiftLine lift={lift} />
                      {hintFor(lift) && <span>{formatTarget(lift.nextTarget!)}</span>}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

const hintFor = ({ nextTarget }: LiftStatus) => nextTarget && targetHint(nextTarget.reason)

const LiftLine = ({ lift }: { lift: LiftStatus }) => {
  const { exercise, trend, changePercent, volume } = lift
  return (
    <>
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="min-w-0 truncate">{exercise.name}</span>
        <TrendMark trend={trend} changePercent={changePercent} />
      </span>
      <span className="flex w-full justify-between gap-2 text-xs text-muted tabular-nums">
        <span>
          {formatVolume(volume.recentKg)} a week
          {volume.beforeKg != null && ', '}
          <VolumeChange now={volume.recentKg} before={volume.beforeKg} />
        </span>
        {hintFor(lift) && <span className="shrink-0 font-semibold text-ink">{hintFor(lift)}</span>}
      </span>
    </>
  )
}

const Next = ({ lift }: { lift: LiftStatus }) =>
  lift.nextTarget && (
    <>
      <strong className="font-semibold">{formatTarget(lift.nextTarget)}</strong>
      {hintFor(lift) && <span className="block text-muted">{hintFor(lift)}</span>}
    </>
  )

/** Where to look first: every muscle with its sets, its lifts and its volume. */
export function MuscleTable({ groups, history, onPick }: { groups: Group[]; history: MuscleHistory; onPick: (muscle: MuscleGroup) => void }) {
  return (
    <Card title="Muscle by muscle" help="Pick a muscle or a lift to see it here. Volume is of the last four weeks against the four before.">
      <Table
        caption="Muscle by muscle"
        rows={groups}
        rowKey={({ muscle }) => muscle}
        columns={[
          {
            header: 'Muscle',
            cell: ({ muscle }) => (
              <button type="button" onClick={() => onPick(muscle)} className="font-medium hover:underline">
                {muscleName(muscle)}
              </button>
            ),
          },
          {
            header: 'Climbing',
            cell: ({ lifts }) => (
              <span className="flex items-center gap-2 tabular-nums">
                <TrendBar lifts={lifts} />
                <span className="whitespace-nowrap">
                  {count(lifts, 'CLIMBING')} of {lifts.length}
                </span>
              </span>
            ),
          },
          {
            header: 'Sets a week',
            numeric: true,
            cell: ({ row: sets }) =>
              sets && (
                <>
                  {isShort(sets, history.setTarget) && (
                    <ArrowDown aria-label="too few" className="mr-0.5 inline size-3.5 text-down" />
                  )}
                  {formatDecimal(sets.recentSets)}
                </>
              ),
          },
          { header: 'Volume a week', numeric: true, cell: ({ lifts }) => formatVolume(volumeOf(lifts).now) },
          {
            header: 'Against before',
            numeric: true,
            cell: ({ lifts }) => {
              const { now, before } = volumeOf(lifts)
              return before != null && <VolumeChange now={now} before={before} />
            },
          },
        ]}
      />
    </Card>
  )
}

const TrendBar = ({ lifts }: { lifts: LiftStatus[] }) => (
  <span
    role="img"
    aria-label={trends.map((trend) => `${count(lifts, trend)} ${trendLabel(trend).toLowerCase()}`).join(', ')}
    className="flex h-1.5 w-full max-w-40 min-w-16 gap-0.5 overflow-hidden rounded-full"
  >
    {trends
      .filter((trend) => count(lifts, trend) > 0)
      .map((trend) => (
        <span key={trend} style={{ flexGrow: count(lifts, trend), background: colors[trend] }} />
      ))}
  </span>
)

/** One muscle and what its lifts do, next to each other. */
export function MuscleCard({ group: { muscle, lifts, row }, history }: { group: Group; history: MuscleHistory }) {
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
                  <span className="block">
                    <Next lift={lift} />
                  </span>
                </span>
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
          { header: 'Next time', wide: true, cell: (lift) => <Next lift={lift} /> },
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
    note: 'Right is getting stronger, up is more volume than in the four weeks before. The ones on the left need you most.',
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
        help={`${map.note} Bigger dots are lifts you do more often. Pick one to open it.${left > 0 ? ` ${left} ${map.missing}.` : ''}`}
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
              ...(lift.nextTarget ? [{ label: 'next time', value: formatTarget(lift.nextTarget) }] : []),
            ],
          }))}
        />
      </ChartCard>
    </div>
  )
}
