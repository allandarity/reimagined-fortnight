import { keepPreviousData, type QueryKey, useQuery, type UseQueryOptions } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { BodyWeightEntry, ExerciseSession, Friend, LiftStatus, MuscleHistory, WeekTotals } from '../api/generated'
import {
  getBodyWeightsOptions,
  getExerciseOptions,
  getMuscleHistoryOptions,
  listFriendsOptions,
  listLiftsOptions,
  listWeeksOptions,
} from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { type LinePoint, Lines, type Series } from '../components/charts/Lines'
import { PairBars, pairColors } from '../components/charts/PairBars'
import { Legend } from '../components/charts/parts'
import { TrendBadge, trendLabel } from '../components/ui/Badges'
import { buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Cockpit } from '../components/ui/Cockpit'
import { Crumbs } from '../components/ui/Crumbs'
import { Field, Select } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Pair } from '../components/ui/Section'
import { Table } from '../components/ui/Table'
import { Improve, isShort, type Tip } from '../features/Improve'
import { formatDay, formatShortDay, parseDay, type WeekCount, weekCounts } from '../lib/dates'
import {
  formatDecimal,
  formatDuration,
  formatEstimate,
  formatPercent,
  formatVolume,
  formatWhole,
  muscleName,
} from '../lib/format'
import { mean } from '../lib/stats'

interface Props {
  /** The friend. */
  id: string
  weeks: WeekCount
  onWeeks: (weeks: WeekCount) => void
}

export function ComparePage({ id, ...props }: Props) {
  const friends = useQuery(listFriendsOptions())
  return (
    <QueryView query={friends}>
      {(all) => {
        const friend = all.find((each) => each.id === id)
        if (!friend) return <p className="text-muted">You aren't sharing with this person, or not any more.</p>
        return <Comparison friend={friend} {...props} />
      }}
    </QueryView>
  )
}

/** Your own first. Undefined when it couldn't be loaded. */
type Both<T> = readonly [T | undefined, T | undefined]

/** The same question about you and about your friend. */
function useBoth<T, E, K extends QueryKey>(
  friend: Friend,
  ask: (person: string | undefined, side: 0 | 1) => UseQueryOptions<T, E, T, K>,
) {
  return [useQuery(ask(undefined, 0)), useQuery(ask(friend.id, 1))] as const
}

function Comparison({ friend, weeks, onWeeks }: { friend: Friend } & Omit<Props, 'id'>) {
  const names: [string, string] = ['You', friend.name]
  const [own, other] = useBoth(friend, (person) => ({
    ...listWeeksOptions({ query: { person, weeks: Number(weeks) } }),
    placeholderData: keepPreviousData,
  }))
  const lately = useBoth(friend, (person) => getMuscleHistoryOptions({ query: { person, weeks: 13 } }))
  const lifts = useBoth(friend, (person) => listLiftsOptions({ query: { person } }))
  const weights = useBoth(friend, (person) => getBodyWeightsOptions({ query: { person } }))
  return (
    <>
      <div className="flex flex-col gap-1">
        <Crumbs>
          <Link to="/friends">Friends</Link>
          {friend.name}
        </Crumbs>
        <PageHeader
          title={`You and ${friend.name}`}
          actions={
            <>
              <Choice label="Period" options={weekCounts} value={weeks} onChange={onWeeks} />
              <Link to="/" search={{ person: friend.id }} className={buttonLook()}>
                See their training
              </Link>
            </>
          }
        />
      </div>
      <QueryView query={own} waitFor={[other, ...lately, ...lifts, ...weights]}>
        {(mine) => (
          <QueryView query={other}>
            {(theirs) =>
              mine.length + theirs.length === 0 ? (
                <p className="text-muted">Neither of you has any workouts yet.</p>
              ) : (
                <>
                  <Learn friend={friend} muscles={[lately[0].data, lately[1].data]} lifts={[lifts[0].data, lifts[1].data]} />
                  <Numbers
                    friend={friend}
                    names={names}
                    weeks={weeks}
                    totals={[mine, theirs]}
                    shared={sharedLifts(lifts[0].data, lifts[1].data)}
                    weighIns={[weights[0].data?.entries ?? [], weights[1].data?.entries ?? []]}
                  />
                </>
              )
            }
          </QueryView>
        )}
      </QueryView>
    </>
  )
}

interface PartProps {
  friend: Friend
  names: [string, string]
  weeks: WeekCount
}

const CLEARLY_MORE = 1.25
/** In percentage points. Twice what counts as holding, as that is how far off either of the two can be. */
const CLEARLY_FURTHER = 5

/** Where the friend does what you could do more of. */
function Learn({
  friend,
  muscles: [mine, theirs],
  lifts: [own, other],
}: {
  friend: Friend
  muscles: Both<MuscleHistory>
  lifts: Both<LiftStatus[]>
}) {
  if (!mine || !theirs || !own || !other) return null
  const { setTarget } = mine
  const sets = new Map(theirs.rows.map((row) => [row.muscle, row.recentSets]))
  const climbing = new Map(other.filter((lift) => lift.trend === 'CLIMBING').map((lift) => [lift.exercise.name, lift]))
  const tips: Tip[] = [
    ...mine.rows
      .filter((row) => isShort(row, setTarget))
      .filter((row) => (sets.get(row.muscle) ?? 0) > row.recentSets * CLEARLY_MORE)
      .map((row) => ({
        key: row.muscle,
        title: `More sets for ${muscleName(row.muscle).toLowerCase()}`,
        why: `${friend.name} does ${formatDecimal(sets.get(row.muscle)!)} a week and you ${formatDecimal(row.recentSets)}.`,
      })),
    ...own
      .filter((lift) => lift.trend === 'SLIPPING' || lift.trend === 'HOLDING')
      .flatMap((lift) => {
        const their = climbing.get(lift.exercise.name)
        if (their?.changePercent == null || lift.changePercent == null) return []
        if (their.changePercent - lift.changePercent < CLEARLY_FURTHER) return []
        const sets = ({ volume }: LiftStatus) => formatDecimal(volume.recentSets)
        return {
          key: lift.exercise.id,
          title: `Ask about ${lift.exercise.name}`,
          why: `It is climbing for ${friend.name} (${formatPercent(their.changePercent)}) with ${sets(their)} sets a week, and ${trendLabel(lift.trend).toLowerCase()} for you (${formatPercent(lift.changePercent)}) with ${sets(lift)}.`,
        }
      }),
  ]
  return tips.length > 0 && <Improve title={`What to learn from ${friend.name}`} tips={tips} />
}

const seriesOf = (names: [string, string]): Series[] =>
  names.map((label, side) => ({ key: String(side), label, color: pairColors[side]! }))
const legendOf = (names: [string, string]) => (
  <Legend items={names.map((label, side) => ({ label, color: pairColors[side]!, mark: 'line' }))} />
)

const measures = [
  { key: 'workouts', title: 'Workouts', of: (week: WeekTotals) => week.workouts, format: formatDecimal },
  { key: 'sets', title: 'Sets', of: (week: WeekTotals) => week.workingSets, format: formatWhole },
  { key: 'volume', title: 'Volume', of: (week: WeekTotals) => week.volumeKg, format: formatVolume },
  {
    key: 'time',
    title: 'Time',
    of: (week: WeekTotals) => week.minutes,
    format: (value: number) => formatDuration(Math.round(value)),
  },
]

/** You as the number, your friend as what to hold it against. Weeks before someone started count for nobody. */
function Numbers({
  friend,
  names,
  weeks,
  totals: sides,
  shared,
  weighIns,
}: PartProps & { totals: [WeekTotals[], WeekTotals[]]; shared: SharedLift[]; weighIns: [BodyWeightEntry[], BodyWeightEntry[]] }) {
  const history = useBoth(friend, (person) => ({
    ...getMuscleHistoryOptions({ query: { person, weeks: Number(weeks) } }),
    placeholderData: keepPreviousData,
  }))
  const starts = [...new Set(sides.flat().map((week) => week.start))].sort().slice(-Number(weeks))
  const rows = starts.map((start) => ({
    start,
    sides: sides.map((side) => side.find((week) => week.start === start)),
  }))
  const muscles = [...new Set(history.flatMap(({ data }) => data?.rows.map((row) => row.muscle) ?? []))]
  const perWeek = (side: 0 | 1, muscle: string) =>
    mean(history[side].data?.rows.find((row) => row.muscle === muscle)?.sets ?? [])
  const latest = weighIns.map((entries) => entries.at(-1)?.trendKg)
  return (
    <Cockpit
      label="Side by side"
      tiles={[
        ...measures.map(({ key, title, of, format }) => ({
          key,
          label: `${title} a week`,
          value: format(mean(sides[0].map(of))),
          context: `${friend.name} ${format(mean(sides[1].map(of)))}`,
          content: (
            <>
              <ChartCard
                title={`${title} per week`}
                legend={legendOf(names)}
                rows={rows.toReversed()}
                rowKey={(row) => row.start}
                columns={[
                  { header: 'Week of', cell: (row) => formatShortDay(row.start) },
                  ...names.map((header, side) => ({
                    header,
                    numeric: true,
                    cell: (row: (typeof rows)[number]) => (row.sides[side] ? format(of(row.sides[side])) : '–'),
                  })),
                ]}
              >
                <Lines
                  fromZero
                  series={seriesOf(names)}
                  format={format}
                  points={rows.map((row) => ({
                    x: parseDay(row.start).getTime(),
                    title: `Week of ${formatShortDay(row.start)}`,
                    values: Object.fromEntries(row.sides.map((week, side) => [side, week ? of(week) : null])),
                  }))}
                />
              </ChartCard>
              {key === 'sets' && (
                <Card
                  title="Sets per muscle group"
                  help="Per week, over the whole period. Assisting muscles count for half a set."
                >
                  <PairBars
                    names={names}
                    format={formatDecimal}
                    rows={muscles
                      .map((muscle) => ({
                        key: muscle,
                        label: muscleName(muscle),
                        values: [perWeek(0, muscle), perWeek(1, muscle)] as [number, number],
                      }))
                      .sort((a, b) => b.values[0] + b.values[1] - a.values[0] - a.values[1])}
                  />
                </Card>
              )}
            </>
          ),
        })),
        shared.length > 0 && {
          key: 'lifts',
          label: 'Lifts in common',
          value: shared.length,
          context: 'in the last six weeks',
          content: <Lifts shared={shared} friend={friend} names={names} weeks={weeks} />,
        },
        weighIns.some((entries) => entries.length > 0) && {
          key: 'weight',
          label: 'Body weight',
          value: latest[0] == null ? '–' : formatEstimate(latest[0]),
          context: latest[1] != null && `${friend.name} ${formatEstimate(latest[1])}`,
          content: <Bodies weighIns={weighIns} names={names} weeks={weeks} />,
        },
      ]}
    />
  )
}

type SharedLift = [LiftStatus, LiftStatus]
const LIFTS_SHOWN = 8

function sharedLifts(mine: LiftStatus[] = [], theirs: LiftStatus[] = []) {
  // Everyone has their own exercises, so the name is all there is to go by
  const byName = new Map(theirs.map((lift) => [lift.exercise.name, lift]))
  // What both do most says most
  const together = ([own, other]: SharedLift) => Math.min(own.sessions, other.sessions)
  return mine
    .flatMap((lift): SharedLift[] => {
      const other = byName.get(lift.exercise.name)
      return other && lift.currentE1rmKg != null && other.currentE1rmKg != null ? [[lift, other]] : []
    })
    .sort((a, b) => together(b) - together(a))
}

function Lifts({ shared, friend, names, weeks }: { shared: SharedLift[] } & PartProps) {
  const [picked, setPicked] = useState<string>()
  const lift = shared.find(([own]) => own.exercise.id === picked) ?? shared[0]!
  return (
    <>
      <Field label="Lift">
        <Select value={lift[0].exercise.id} onChange={(event) => setPicked(event.target.value)} className="max-w-sm">
          {shared.map(([own]) => (
            <option key={own.exercise.id} value={own.exercise.id}>
              {own.exercise.name}
            </option>
          ))}
        </Select>
      </Field>
      <LiftOverTime key={lift[0].exercise.id} lift={lift} friend={friend} names={names} weeks={weeks} />
      <Pair>
        <Card
          title="Estimated 1RM now"
          help="The ones you both do most first. Free weights compare well, but machines and cables differ from gym to gym."
        >
          <PairBars
            shortened={LIFTS_SHOWN}
            names={names}
            format={formatEstimate}
            rows={shared.map(([own, other]) => ({
              key: own.exercise.id,
              label: own.exercise.name,
              values: [own.currentE1rmKg!, other.currentE1rmKg!],
            }))}
          />
        </Card>
        <Card title="Who is moving" help="The best of the last four sessions against the best of the four before.">
          <Table
            caption="Trend per lift"
            shortened={LIFTS_SHOWN}
            rows={shared}
            rowKey={([own]) => own.exercise.id}
            columns={[
              { header: 'Lift', cell: ([own]) => own.exercise.name },
              ...names.map((header, side) => ({
                header,
                cell: (pair: SharedLift) => (
                  <TrendBadge trend={pair[side]!.trend} changePercent={pair[side]!.changePercent} />
                ),
              })),
            ]}
          />
        </Card>
      </Pair>
    </>
  )
}

const DAY = 24 * 60 * 60_000

function LiftOverTime({ lift, friend, names, weeks }: { lift: SharedLift } & PartProps) {
  const both = useBoth(friend, (person, side) =>
    getExerciseOptions({ path: { id: lift[side].exercise.id }, query: { person } }),
  )
  const all = both.map(({ data }) => (data?.sessions ?? []).filter((session) => session.e1rmKg != null))
  const last = Math.max(
    ...all.map((sessions) => (sessions.length ? parseDay(sessions.at(-1)!.startedAt).getTime() : 0)),
  )
  const sides = all.map((sessions) =>
    sessions.filter((session) => parseDay(session.startedAt).getTime() > last - Number(weeks) * 7 * DAY),
  )
  const starts = sides.map((sessions) => mean(sessions.slice(0, 3).map((session) => session.e1rmKg!)))
  const progress = (session: ExerciseSession, side: number) => (session.e1rmKg! / starts[side]! - 1) * 100
  const table = (value: (session: ExerciseSession, side: number) => string) => ({
    rows: sides
      .flatMap((sessions, side) => sessions.map((session) => ({ session, side })))
      .sort((a, b) => b.session.startedAt.localeCompare(a.session.startedAt)),
    rowKey: ({ session }: { session: ExerciseSession }) => session.workoutId,
    columns: [
      { header: 'Date', cell: ({ session }: { session: ExerciseSession }) => formatDay(session.startedAt) },
      { header: 'Who', cell: ({ side }: { side: number }) => names[side] },
      {
        header: 'Value',
        numeric: true,
        cell: ({ session, side }: { session: ExerciseSession; side: number }) => value(session, side),
      },
    ],
  })
  const points = (value: (session: ExerciseSession, side: number) => number): LinePoint[] =>
    byTime(
      sides.flatMap((sessions, side) =>
        sessions.map((session) => ({ day: session.startedAt.slice(0, 10), side, value: value(session, side) })),
      ),
    )
  const name = lift[0].exercise.name
  return (
    <Pair>
      <ChartCard
        title={`${name}: estimated 1RM`}
        legend={legendOf(names)}
        {...table((session) => formatEstimate(session.e1rmKg!))}
      >
        <Lines series={seriesOf(names)} format={formatEstimate} points={points((session) => session.e1rmKg!)} />
      </ChartCard>
      <ChartCard
        title={`${name}: progress`}
        help="Since the first three sessions of the period, which makes it fair whoever is stronger."
        legend={legendOf(names)}
        {...table((session, side) => formatPercent(progress(session, side)))}
      >
        <Lines series={seriesOf(names)} format={formatPercent} points={points(progress)} />
      </ChartCard>
    </Pair>
  )
}

/** One point per day that holds whoever has a value that day. */
function byTime(values: { day: string; side: number; value: number }[]): LinePoint[] {
  const days = Map.groupBy(values, (each) => each.day)
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, sides]) => ({
      x: parseDay(day).getTime(),
      title: formatDay(day),
      values: Object.fromEntries(sides.map(({ side, value }) => [side, value])),
    }))
}

function Bodies({ weighIns, names, weeks }: { weighIns: [BodyWeightEntry[], BodyWeightEntry[]] } & Omit<PartProps, 'friend'>) {
  const values = weighIns.flatMap((entries, side) =>
    entries.map((entry) => ({ day: entry.date, side, value: entry.trendKg })),
  )
  const last = Math.max(0, ...values.map(({ day }) => parseDay(day).getTime()))
  const shown = values.filter(({ day }) => parseDay(day).getTime() > last - Number(weeks) * 7 * DAY)
  if (shown.length === 0) return null
  return (
    <ChartCard
      title="Body weight"
      help="Without the daily swings."
      legend={legendOf(names)}
      rows={shown.toSorted((a, b) => b.day.localeCompare(a.day))}
      rowKey={({ day, side }) => `${day} ${side}`}
      columns={[
        { header: 'Day', cell: ({ day }) => formatDay(day) },
        { header: 'Who', cell: ({ side }) => names[side] },
        { header: 'Trend', numeric: true, cell: ({ value }) => formatEstimate(value) },
      ]}
    >
      <Lines series={seriesOf(names)} format={formatEstimate} points={byTime(shown)} />
    </ChartCard>
  )
}
