import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { WorkoutSummary } from '../api/generated'
import { listWeeksOptions, listWorkoutsOptions } from '../api/generated/@tanstack/react-query.gen'
import { MiniBars } from '../components/charts/MiniBars'
import { TrainingCalendar } from '../components/charts/TrainingCalendar'
import { RecordBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Cockpit } from '../components/ui/Cockpit'
import { Select } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Improve, useLifts } from '../features/Improve'
import { NoTraining } from '../features/NoTraining'
import { useRoutines } from '../features/Routines'
import { WeekChart, type WeekMeasure, weekShape } from '../features/WeekCharts'
import { workoutName } from '../features/WeekStrip'
import { formatBeaten, RoutineResults, routinesInUse, workoutTips } from '../features/WhatWorks'
import { WorkoutChart, workoutShape } from '../features/WorkoutHistory'
import { addDays, formatDay, formatWeek, formatWeekday, weekStart } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean, sum } from '../lib/stats'

const WEEKS_AT_FIRST = 6
const RECENT = 20
const WEEKS_CHARTED = 26

interface Props {
  /** Only workouts of this routine. */
  routine?: string
  onRoutine: (routine?: string) => void
}

export function WorkoutsPage(props: Props) {
  const workouts = useQuery(listWorkoutsOptions({ query: { person: usePerson() } }))
  // For the tips on top
  const above = [useLifts(), useRoutines()]
  return (
    <QueryView query={workouts} waitFor={above}>
      {(all) => (all.length === 0 ? <NoTraining /> : <Workouts all={all} {...props} />)}
    </QueryView>
  )
}

const steps = [
  { value: 'week', label: 'Per week' },
  { value: 'workout', label: 'Per workout' },
] as const

function Workouts({ all, routine: picked, onRoutine }: { all: WorkoutSummary[] } & Props) {
  const [step, setStep] = useState<(typeof steps)[number]['value']>('week')
  const weeks = useQuery(listWeeksOptions({ query: { person: usePerson(), weeks: WEEKS_CHARTED } })).data ?? []
  const lifts = useLifts().data
  const plans = useRoutines().data
  const navigate = useNavigate()
  const routines = new Map(all.toReversed().flatMap(({ routine: each }) => (each ? [[each.id, each.name]] : [])))
  // An address can be older than a routine that was renamed or removed
  const routine = picked && routines.has(picked) ? picked : undefined
  const shown = routine ? all.filter((workout) => workout.routine?.id === routine) : all
  const recent = shown.slice(-RECENT)
  const inUse = routinesInUse(all)
  // The weeks are of all workouts together, so a routine is only shown per workout
  const byWeek = !routine && weeks.length > 0
  const average = (of: (workout: WorkoutSummary) => number) => mean(recent.map(of))
  const shape = (measure: WeekMeasure) => (
    <MiniBars values={byWeek ? weekShape(weeks, measure) : workoutShape(recent, measure)} />
  )
  const chart = (measure: WeekMeasure) => (
    <div className="flex min-w-0 flex-col gap-3">
      {byWeek && <Choice label="A column for every" options={steps} value={step} onChange={setStep} />}
      {byWeek && step === 'week' ? (
        <WeekChart measure={measure} weeks={weeks} onWeek={(week) => navigate({ to: '/', search: { week } })} />
      ) : (
        <WorkoutChart measure={measure} workouts={recent} />
      )}
    </div>
  )
  const context = `on average, the last ${recent.length}`
  return (
    <>
      <PageHeader
        title="Workouts"
        actions={
          routines.size > 0 && (
            <Select
              aria-label="Routine"
              value={routine ?? ''}
              onChange={(event) => onRoutine(event.target.value || undefined)}
              className="w-full sm:w-56"
            >
              <option value="">All workouts</option>
              {[...routines].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )
        }
      />
      {!routine && lifts && plans && <Improve tips={workoutTips(all, lifts, plans)} />}
      <Cockpit
        label="Your workouts in numbers"
        tiles={[
          {
            key: 'list',
            label: 'Workouts',
            value: formatWhole(shown.length),
            context: `last on ${formatDay(shown.at(-1)!.startedAt)}`,
            content: <ByWeek workouts={shown} />,
          },
          {
            key: 'lifts',
            label: 'Lifts up on last time',
            value: formatBeaten(recent),
            context,
            shape: shape('lifts'),
            content: (
              <>
                {!routine && inUse.length > 0 && <RoutineResults inUse={inUse} />}
                {chart('lifts')}
              </>
            ),
          },
          {
            key: 'volume',
            label: 'Volume a workout',
            value: formatVolume(average((each) => each.volumeKg)),
            context,
            shape: shape('volume'),
            content: chart('volume'),
          },
          {
            key: 'sets',
            label: 'Sets a workout',
            value: formatWhole(average((each) => each.workingSets)),
            context,
            shape: shape('sets'),
            content: chart('sets'),
          },
          {
            key: 'time',
            label: 'Time a workout',
            value: formatDuration(Math.round(average((each) => each.minutes))),
            context,
            shape: shape('time'),
            content: chart('time'),
          },
          {
            key: 'year',
            label: 'The last year',
            value: plural(new Set(withinYear(shown)).size, 'day'),
            context: 'as a calendar',
            content: <Year workouts={shown} />,
          },
        ]}
      />
    </>
  )
}

const WEEKS_IN_YEAR = 53
const day = (workout: WorkoutSummary) => workout.startedAt.slice(0, 10)
const withinYear = (workouts: WorkoutSummary[]) => {
  const from = addDays(weekStart(day(workouts.at(-1)!)), -7 * (WEEKS_IN_YEAR - 1))
  return workouts.map(day).filter((each) => each >= from)
}

function Year({ workouts }: { workouts: WorkoutSummary[] }) {
  const byDay = Map.groupBy(workouts, day)
  return (
    <Card title="The last year" help="Pick a day to open its workout.">
      <TrainingCalendar
        until={day(workouts.at(-1)!)}
        weeks={WEEKS_IN_YEAR}
        days={new Map([...byDay].map(([each, trained]) => [each, { sets: sum(trained.map((workout) => workout.workingSets)) }]))}
        link={(each, look) => {
          const trained = byDay.get(each)!
          const label = `${formatWeekday(each)}: ${trained.map((workout) => `${workoutName(workout)}, ${plural(workout.workingSets, 'set')}`).join(' and ')}`
          return <Link to="/workouts/$id" params={{ id: trained[0]!.id }} aria-label={label} title={label} {...look} />
        }}
      />
    </Card>
  )
}

function ByWeek({ workouts }: { workouts: WorkoutSummary[] }) {
  const [count, setCount] = useState(WEEKS_AT_FIRST)
  const weeks = [...Map.groupBy(workouts.toReversed(), (workout) => weekStart(workout.startedAt.slice(0, 10)))]
  return (
    <Card>
      {weeks.slice(0, count).map(([start, inWeek]) => (
        <section key={start} className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-muted">
            <Link to="/" search={{ week: start }} className="hover:underline">
              {formatWeek(start, addDays(start, 6))}
            </Link>
          </h2>
          <ul className="-mx-2">
            {inWeek.map((workout) => (
              <li key={workout.id}>
                <Link
                  to="/workouts/$id"
                  params={{ id: workout.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-lg px-2 py-1.5 text-sm hover:bg-well md:grid-cols-[minmax(0,1fr)_9rem_5rem_9rem_5rem]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{workoutName(workout)}</span>
                    <span className="text-muted">{formatWeekday(workout.startedAt)}</span>
                  </span>
                  <span className="text-right md:text-left">
                    {workout.liftsCompared > 0 && `${workout.liftsImproved} of ${workout.liftsCompared} up`}
                  </span>
                  <span className="max-md:hidden">
                    {workout.records > 0 && <RecordBadge>{workout.records}</RecordBadge>}
                  </span>
                  <span className="text-muted tabular-nums md:text-right">
                    {plural(workout.workingSets, 'set')}, {formatVolume(workout.volumeKg)}
                  </span>
                  <span className="text-right text-muted tabular-nums">{formatDuration(workout.minutes)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {weeks.length > count && (
        <Button className="self-start" onClick={() => setCount(count + 12)}>
          Show older weeks
        </Button>
      )}
    </Card>
  )
}
