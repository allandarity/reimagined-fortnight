import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { ExerciseSession, Friend, LiftStatus, WeekTotals } from '../api/generated'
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

function Comparison({ friend, weeks, onWeeks }: { friend: Friend } & Omit<Props, 'id'>) {
  const names: [string, string] = ['You', friend.name]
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
      <Learn friend={friend} />
      <Numbers friend={friend} names={names} weeks={weeks} />
    </>
  )
}

interface PartProps {
  friend: Friend
  names: [string, string]
  weeks: WeekCount
}

const CLEARLY_MORE = 1.25

/** Where the friend does what you could do more of. */
function Learn({ friend }: { friend: Friend }) {
  const people = [undefined, friend.id]
  const [mine, theirs] = useQueries({
    queries: people.map((person) => getMuscleHistoryOptions({ query: { person, weeks: 13 } })),
  })
  const [own, other] = useQueries({ queries: people.map((person) => listLiftsOptions({ query: { person } })) })
  if (!mine?.data || !theirs?.data || !own?.data || !other?.data) return null
  const { setTarget } = mine.data
  const sets = new Map(theirs.data.rows.map((row) => [row.muscle, row.recentSets]))
  const climbing = new Map(
    other.data.filter((lift) => lift.trend === 'CLIMBING').map((lift) => [lift.exercise.name, lift]),
  )
  const tips: Tip[] = [
    ...mine.data.rows
      .filter((row) => isShort(row, setTarget))
      .filter((row) => (sets.get(row.muscle) ?? 0) > row.recentSets * CLEARLY_MORE)
      .map((row) => ({
        key: row.muscle,
        title: `More sets for ${muscleName(row.muscle).toLowerCase()}`,
        why: `${friend.name} does ${formatDecimal(sets.get(row.muscle)!)} a week and you ${formatDecimal(row.recentSets)}.`,
      })),
    ...own.data
      .filter((lift) => (lift.trend === 'SLIPPING' || lift.trend === 'HOLDING') && climbing.has(lift.exercise.name))
      .map((lift) => ({
        key: lift.exercise.id,
        title: `Ask about ${lift.exercise.name}`,
        why: `It is climbing for ${friend.name} (${formatPercent(climbing.get(lift.exercise.name)!.changePercent ?? 0)}) and ${trendLabel(lift.trend).toLowerCase()} for you (${formatPercent(lift.changePercent ?? 0)}).`,
      })),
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
function Numbers({ friend, names, weeks }: PartProps) {
  const [mine, theirs] = useQueries({
    queries: [undefined, friend.id].map((person) => ({
      ...listWeeksOptions({ query: { person, weeks: Number(weeks) } }),
      placeholderData: keepPreviousData,
    })),
  }) as [ReturnType<typeof useQuery<WeekTotals[]>>, ReturnType<typeof useQuery<WeekTotals[]>>]
  const [first, second] = useQueries({
    queries: [undefined, friend.id].map((person) => ({
      ...getMuscleHistoryOptions({ query: { person, weeks: Number(weeks) } }),
      placeholderData: keepPreviousData,
    })),
  })
  const missing = [mine, theirs].find((query) => query.data === undefined)
  const sides = [mine.data ?? [], theirs.data ?? []] as const
  const starts = [...new Set(sides.flat().map((week) => week.start))].sort().slice(-Number(weeks))
  const rows = starts.map((start) => ({
    start,
    sides: sides.map((side) => side.find((week) => week.start === start)),
  }))
  const muscles = [...new Set([first, second].flatMap((query) => query?.data?.rows.map((row) => row.muscle) ?? []))]
  const perWeek = (query: typeof first, muscle: string) =>
    mean(query?.data?.rows.find((row) => row.muscle === muscle)?.sets ?? [])
  const shared = useSharedLifts(friend)
  const trends = useBodyTrends(friend)
  const latest = trends.map((entries) => entries.at(-1)?.trendKg)
  if (missing) return <QueryView query={missing}>{() => null}</QueryView>
  if (starts.length === 0) return <p className="text-muted">Neither of you has any workouts yet.</p>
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
                        values: [perWeek(first, muscle), perWeek(second, muscle)] as [number, number],
                      }))
                      .sort((a, b) => b.values[0] + b.values[1] - a.values[0] - a.values[1])}
                  />
                </Card>
              )}
            </>
          ),
        })),
        !!shared?.length && {
          key: 'lifts',
          label: 'Lifts in common',
          value: shared.length,
          context: 'in the last six weeks',
          content: <Lifts shared={shared} friend={friend} names={names} weeks={weeks} />,
        },
        trends.some((entries) => entries.length > 0) && {
          key: 'weight',
          label: 'Body weight',
          value: latest[0] == null ? '–' : formatEstimate(latest[0]),
          context: latest[1] != null && `${friend.name} ${formatEstimate(latest[1])}`,
          content: <Bodies trends={trends} names={names} weeks={weeks} />,
        },
      ]}
    />
  )
}

type SharedLift = [LiftStatus, LiftStatus]
const LIFTS_SHOWN = 8

function useSharedLifts(friend: Friend) {
  const mine = useQuery(listLiftsOptions({ query: {} }))
  const theirs = useQuery(listLiftsOptions({ query: { person: friend.id } }))
  if (!mine.data || !theirs.data) return null
  // Everyone has their own exercises, so the name is all there is to go by
  const byName = new Map(theirs.data.map((lift) => [lift.exercise.name, lift]))
  // What both do most says most
  const together = ([own, other]: SharedLift) => Math.min(own.sessions, other.sessions)
  return mine.data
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
  const own = useQuery(getExerciseOptions({ path: { id: lift[0].exercise.id }, query: {} }))
  const other = useQuery(getExerciseOptions({ path: { id: lift[1].exercise.id }, query: { person: friend.id } }))
  const all = [own, other].map((query) => (query.data?.sessions ?? []).filter((session) => session.e1rmKg != null))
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

function useBodyTrends(friend: Friend) {
  const own = useQuery(getBodyWeightsOptions({ query: {} })).data?.entries ?? []
  const other = useQuery(getBodyWeightsOptions({ query: { person: friend.id } })).data?.entries ?? []
  return [own, other] as const
}

function Bodies({ trends, names, weeks }: { trends: ReturnType<typeof useBodyTrends> } & Omit<PartProps, 'friend'>) {
  const values = trends.flatMap((entries, side) =>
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
