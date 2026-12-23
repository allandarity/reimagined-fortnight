import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { WorkoutSummary } from '../api/generated'
import { listWeeksOptions, listWorkoutsOptions } from '../api/generated/@tanstack/react-query.gen'
import { TrainingCalendar } from '../components/charts/TrainingCalendar'
import { RecordBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Field, Select } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Section } from '../components/ui/Section'
import { Improve } from '../features/Improve'
import { NoTraining } from '../features/NoTraining'
import { WeekHistory } from '../features/WeekCharts'
import { workoutName } from '../features/WeekStrip'
import { RoutineResults, routinesInUse, workoutTips } from '../features/WhatWorks'
import { WorkoutHistory } from '../features/WorkoutHistory'
import { addDays, formatWeek, formatWeekday, weekStart } from '../lib/dates'
import { formatDuration, formatVolume } from '../lib/format'
import { usePerson } from '../lib/person'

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
  return (
    <QueryView query={workouts}>
      {(all) => (all.length === 0 ? <NoTraining /> : <Workouts all={all} {...props} />)}
    </QueryView>
  )
}

function Workouts({ all, routine, onRoutine }: { all: WorkoutSummary[] } & Props) {
  const routines = new Map(all.toReversed().flatMap(({ routine: each }) => (each ? [[each.id, each.name]] : [])))
  const shown = routine ? all.filter((workout) => workout.routine?.id === routine) : all
  const last = all.at(-1)!.startedAt.slice(0, 10)
  const inUse = routinesInUse(all)
  const byDay = new Map(shown.map((workout) => [workout.startedAt.slice(0, 10), workout]))
  return (
    <>
      <PageHeader title="Workouts" note={`${shown.length} so far`} />
      {routines.size > 0 && (
        <Field label="Routine">
          <Select value={routine ?? ''} onChange={(event) => onRoutine(event.target.value || undefined)} className="w-full sm:w-64">
            <option value="">All workouts</option>
            {[...routines].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {!routine && <Improve tips={workoutTips(all)} />}
      {!routine && inUse.length > 0 && <RoutineResults inUse={inUse} />}
      <Card title="The last year" note="Pick a day to open its workout.">
        <TrainingCalendar
          until={last}
          weeks={53}
          days={new Map([...byDay].map(([day, workout]) => [day, { sets: workout.workingSets }]))}
          link={(day, look) => {
            const workout = byDay.get(day)!
            const label = `${formatWeekday(day)}: ${workoutName(workout)}, ${workout.workingSets} sets`
            return <Link to="/workouts/$id" params={{ id: workout.id }} aria-label={label} title={label} {...look} />
          }}
        />
      </Card>
      <OverTime key={routine} workouts={shown} byWeek={!routine} />
      <ByWeek workouts={shown} />
    </>
  )
}

const steps = [
  { value: 'week', label: 'Per week' },
  { value: 'workout', label: 'Per workout' },
] as const

function OverTime({ workouts, byWeek }: { workouts: WorkoutSummary[]; byWeek: boolean }) {
  const [step, setStep] = useState<(typeof steps)[number]['value']>(byWeek ? 'week' : 'workout')
  const weeks = useQuery({
    ...listWeeksOptions({ query: { person: usePerson(), weeks: WEEKS_CHARTED } }),
    enabled: byWeek,
  })
  const navigate = useNavigate()
  return (
    <Section title="Over time" note={`Pick a column to open that ${step}.`}>
      {byWeek && <Choice label="A column for every" options={steps} value={step} onChange={setStep} />}
      {step === 'workout' ? (
        <WorkoutHistory workouts={workouts.slice(-RECENT)} />
      ) : (
        <QueryView query={weeks}>
          {(all) => <WeekHistory weeks={all} onWeek={(week) => navigate({ to: '/', search: { week } })} />}
        </QueryView>
      )}
    </Section>
  )
}

function ByWeek({ workouts }: { workouts: WorkoutSummary[] }) {
  const [count, setCount] = useState(WEEKS_AT_FIRST)
  const weeks = [...Map.groupBy(workouts.toReversed(), (workout) => weekStart(workout.startedAt.slice(0, 10)))]
  return (
    <>
      {weeks.slice(0, count).map(([start, inWeek]) => (
        <section key={start} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">
            <Link to="/" search={{ week: start }} className="hover:underline">
              {formatWeek(start, addDays(start, 6))}
            </Link>
          </h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-card">
            {inWeek.map((workout) => (
              <li key={workout.id}>
                <Link
                  to="/workouts/$id"
                  params={{ id: workout.id }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-well md:grid-cols-[minmax(0,1fr)_9rem_5rem_9rem_5rem]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{workoutName(workout)}</span>
                    <span className="text-muted">{formatWeekday(workout.startedAt)}</span>
                  </span>
                  <span className="text-right md:text-left">
                    {workout.liftsImproved} of {workout.liftsCompared} up
                  </span>
                  <span className="max-md:hidden">
                    {workout.records > 0 && <RecordBadge>{workout.records}</RecordBadge>}
                  </span>
                  <span className="text-muted tabular-nums md:text-right">
                    {workout.workingSets} sets, {formatVolume(workout.volumeKg)}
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
    </>
  )
}
