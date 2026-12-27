import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowDown } from 'lucide-react'
import { useState } from 'react'
import type { MuscleGroup, MuscleHistory, MuscleHistoryRow } from '../api/generated'
import { getMuscleHistoryOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Legend } from '../components/charts/parts'
import { Web, webLegend } from '../components/charts/Web'
import { TrendBadge } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Pair } from '../components/ui/Section'
import { Table } from '../components/ui/Table'
import { Improve, isPlenty, isShort, muscleTips, NextWeekLink } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { useNextWeek } from '../features/NextWeek'
import { NoTraining } from '../features/NoTraining'
import { VolumeAgainst } from '../features/VolumeAgainst'
import { formatShortDay, type WeekCount, weekCounts } from '../lib/dates'
import { formatDecimal, muscleName, plural } from '../lib/format'
import { usePerson } from '../lib/person'

export function MusclesPage({ weeks, onWeeks }: { weeks: WeekCount; onWeeks: (weeks: WeekCount) => void }) {
  const plan = useNextWeek()
  const history = useQuery({
    ...getMuscleHistoryOptions({ query: { person: usePerson(), weeks: Number(weeks) } }),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title="Muscles" note="Which muscles get enough work, which don't, and what to do about it." />
      <QueryView query={history}>
        {(data) =>
          data.weeks.length === 0 ? (
            <NoTraining />
          ) : (
            <>
              {!plan.isPending && (
                <Improve tips={muscleTips(data.rows, data.setTarget, plan.data)} actions={<NextWeekLink />} />
              )}
              <Muscles history={data} weeks={weeks} onWeeks={onWeeks} />
            </>
          )
        }
      </QueryView>
    </>
  )
}

function Muscles({ history, weeks, onWeeks }: { history: MuscleHistory } & Parameters<typeof MusclesPage>[0]) {
  const { rows, setTarget } = history
  const main = rows.filter((row) => row.hasTarget)
  const small = rows.filter((row) => !row.hasTarget)
  // The one that needs it most is the one to look at first
  const [picked, setPicked] = useState<MuscleGroup>(
    () => main.toSorted((a, b) => a.recentSets - b.recentSets).find((row) => row.recentSets > 0)?.muscle ?? 'CHEST',
  )
  const row = rows.find((each) => each.muscle === picked) ?? main[0]!
  const period = weekCounts.find((count) => count.value === weeks)!.label.toLowerCase().replace('a year', 'year')
  const before = `Before that, in the last ${period}`
  const target = `${setTarget.min}–${setTarget.max} sets, enough for most people`
  return (
    <>
      <Choice label="Compare with the last" options={weekCounts} value={weeks} onChange={onWeeks} />
      <Pair>
        <ChartCard
          title="Sets a week per muscle"
          note="A dent is a muscle that gets less than the rest. Pick one to see what trains it."
          legend={<Legend items={webLegend('Last four weeks', before, target)} />}
          rows={rows}
          rowKey={(each) => each.muscle}
          columns={[
            { header: 'Muscle', cell: (each) => muscleName(each.muscle) },
            { header: 'Last four weeks', numeric: true, cell: (each) => formatDecimal(each.recentSets) },
            {
              header: 'Before',
              numeric: true,
              cell: (each) => (each.earlierSets == null ? '–' : formatDecimal(each.earlierSets)),
            },
          ]}
        >
          <Web
            spokes={main.map((each) => ({
              key: each.muscle,
              label: muscleName(each.muscle),
              now: each.recentSets,
              before: each.earlierSets,
            }))}
            format={formatDecimal}
            nowLabel="last four weeks"
            beforeLabel="before"
            target={setTarget}
            picked={picked}
            onPick={(key) => setPicked(key as MuscleGroup)}
          />
          <PickMuscle rows={main} picked={picked} onPick={setPicked} target={setTarget} />
          {small.length > 0 && (
            <div className="border-t border-line pt-3">
              <p className="mb-2 text-sm text-muted">
                Small muscles that work along in most exercises, so a low number is no problem.
              </p>
              <PickMuscle rows={small} picked={picked} onPick={setPicked} target={setTarget} />
            </div>
          )}
        </ChartCard>
        <Muscle key={row.muscle} row={row} history={history} />
      </Pair>
    </>
  )
}

interface PickProps {
  rows: MuscleHistoryRow[]
  picked: MuscleGroup
  onPick: (muscle: MuscleGroup) => void
  target: MuscleHistory['setTarget']
}

const PickMuscle = ({ rows, picked, onPick, target }: PickProps) => (
  <ul className="flex flex-wrap gap-1.5">
    {rows.map((row) => (
      <li key={row.muscle}>
        <button
          type="button"
          aria-pressed={row.muscle === picked}
          onClick={() => onPick(row.muscle)}
          className="rounded-md border border-line px-2.5 py-1.5 text-sm hover:border-muted aria-pressed:border-accent aria-pressed:ring-1 aria-pressed:ring-accent"
        >
          {muscleName(row.muscle)} <strong className="font-semibold tabular-nums">{formatDecimal(row.recentSets)}</strong>
          {isShort(row, target) && (
            <span className="font-medium">
              {' '}
              <ArrowDown aria-hidden className="inline size-3.5 text-down" /> low
            </span>
          )}
          {isPlenty(row, target) && <span className="text-muted"> a lot</span>}
        </button>
      </li>
    ))}
  </ul>
)

/** What a muscle gets, from which exercises, and whether those are going anywhere. */
function Muscle({ row, history }: { row: MuscleHistoryRow; history: MuscleHistory }) {
  const name = muscleName(row.muscle)
  const { min } = history.setTarget
  const climbing = row.exercises.filter((each) => each.trend === 'CLIMBING').length
  const lifts = useQuery(listLiftsOptions({ query: { person: usePerson() } })).data ?? []
  const volumes = new Map(lifts.map(({ exercise, volume }) => [exercise.id, volume]))
  const known = row.exercises.filter((each) => each.trend !== 'NEW').length
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <ChartCard
        title={`${name}, week by week`}
        legend={
          row.hasTarget && <Legend items={[{ label: `${min} sets a week`, color: 'var(--muted)', mark: 'dashes' }]} />
        }
        rows={history.weeks.map((week, index) => ({ week, sets: row.sets[index] ?? 0 })).toReversed()}
        rowKey={({ week }) => week}
        columns={[
          {
            header: 'Week of',
            cell: ({ week }) => (
              <Link to="/" search={{ week }} className="hover:underline">
                {formatShortDay(week)}
              </Link>
            ),
          },
          { header: 'Sets', numeric: true, cell: ({ sets }) => formatDecimal(sets) },
        ]}
      >
        <Columns
          height={200}
          valueLabel="sets"
          format={formatDecimal}
          reference={row.hasTarget ? min : undefined}
          points={history.weeks.map((week, index) => ({
            key: week,
            label: formatShortDay(week),
            title: `Week of ${formatShortDay(week)}`,
            value: row.sets[index] ?? 0,
          }))}
        />
      </ChartCard>
      <Card
        title={`What trains your ${name.toLowerCase()}`}
        note={
          row.exercises.length === 0
            ? 'Nothing in the last four weeks.'
            : known > 0 &&
              `${climbing} of ${plural(known, 'lift')} climbing. When sets go up but the lifts don't, more sets are not the answer.`
        }
      >
        {row.exercises.length > 0 && (
          <Table
            caption={`Exercises for ${name.toLowerCase()}`}
            shortened={8}
            rows={row.exercises}
            rowKey={({ exercise }) => exercise.id}
            columns={[
              { header: 'Exercise', cell: ({ exercise }) => <LiftLink exercise={exercise} className="font-medium" /> },
              { header: 'Sets a week', numeric: true, cell: ({ sets }) => formatDecimal(sets) },
              {
                header: 'Volume a week',
                numeric: true,
                cell: ({ exercise }) => {
                  const volume = volumes.get(exercise.id)
                  return volume ? <VolumeAgainst now={volume.recentKg} before={volume.beforeKg} /> : '–'
                },
              },
              {
                header: 'Trend',
                cell: ({ trend, changePercent }) => <TrendBadge trend={trend} changePercent={changePercent} />,
              },
            ]}
          />
        )}
      </Card>
    </div>
  )
}
