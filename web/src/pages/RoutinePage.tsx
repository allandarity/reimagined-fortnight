import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Pencil, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { errorText } from '../api/errors'
import type { RoutineDetail } from '../api/generated'
import {
  deleteRoutineMutation,
  getRoutineOptions,
  updateRoutineMutation,
} from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Crumbs } from '../components/ui/Crumbs'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Section } from '../components/ui/Section'
import { Stat, StatRow } from '../components/ui/Stat'
import { Improve, liftTips, useImprovements } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { PlanTable } from '../features/PlanTable'
import { RoutineEditor } from '../features/RoutineEditor'
import { WorkoutHistory } from '../features/WorkoutHistory'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'

const RECENT = 6
const HISTORY = 26

export function RoutinePage({ id, onGone }: { id: string; onGone: () => void }) {
  const routine = useQuery(getRoutineOptions({ path: { id }, query: { person: usePerson() } }))
  return <QueryView query={routine}>{(detail) => <Routine detail={detail} onGone={onGone} />}</QueryView>
}

function Routine({ detail, onGone }: { detail: RoutineDetail; onGone: () => void }) {
  const person = usePerson()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const { routine, workouts } = detail
  const recent = workouts.slice(-RECENT)
  const planned = new Set(routine.exercises.map(({ exercise }) => exercise.id))
  const { lifts } = useImprovements()
  const save = useMutation({
    ...updateRoutineMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      setEditing(false)
    },
  })
  const forget = useMutation({
    ...deleteRoutineMutation(),
    onSuccess: async () => {
      if (!routine.learnable) onGone()
      await queryClient.invalidateQueries()
    },
  })
  return (
    <>
      <div className="flex flex-col gap-3">
        <Crumbs>
          <Link to="/routines">Routines</Link>
          {routine.name}
        </Crumbs>
        <PageHeader
          title={routine.name}
          note={
            routine.saved
              ? 'Your own plan. It stays as it is until you change it.'
              : 'Learned from your last six times. It follows along when you change what you do.'
          }
          actions={
            !person &&
            !editing && (
              <>
                {routine.saved && (
                  <Button disabled={forget.isPending} onClick={() => forget.mutate({ path: { id: routine.id } })}>
                    <RotateCcw aria-hidden className="size-4" />
                    {routine.learnable ? 'Learn it from my workouts' : 'Remove'}
                  </Button>
                )}
                <Button onClick={() => setEditing(true)}>
                  <Pencil aria-hidden className="size-4" />
                  Change
                </Button>
              </>
            )
          }
        />
      </div>
      {forget.isError && <ErrorNotice>{errorText(forget.error)}</ErrorNotice>}
      {editing ? (
        <RoutineEditor
          start={routine.exercises.map(({ exercise, sets }) => ({ exercise, sets }))}
          saving={save.isPending}
          error={save.error}
          onSave={(exercises) => save.mutate({ path: { id: routine.id }, body: { exercises } })}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Card title="The plan" note="Targets build on the last time you did each exercise, in any workout.">
          <PlanTable exercises={routine.exercises} attendance />
        </Card>
      )}
      {lifts && !editing && <Improve tips={liftTips(lifts.filter((lift) => planned.has(lift.exercise.id)))} />}
      {recent.length > 0 && (
        <>
          <Card title={`The last ${recent.length} times, on average`}>
            <StatRow>
              <Stat
                label="How often"
                value={routine.daysBetween == null ? '–' : `Every ${routine.daysBetween} days`}
                context={routine.lastDone && `last on ${formatShortDay(routine.lastDone)}`}
              />
              <Stat label="Duration" value={formatDuration(Math.round(mean(recent.map((each) => each.minutes))))} />
              <Stat label="Working sets" value={formatWhole(mean(recent.map((each) => each.workingSets)))} />
              <Stat label="Volume" value={formatVolume(mean(recent.map((each) => each.volumeKg)))} />
            </StatRow>
          </Card>
          <Section
            title="Over time"
            note={
              <>
                Pick a column to open that workout, or see{' '}
                <Link to="/workouts" search={{ routine: routine.id }} className="underline">
                  all {workouts.length} as a list
                </Link>
                .
              </>
            }
          >
            <WorkoutHistory workouts={workouts.slice(-HISTORY)} />
          </Section>
          <Attendance detail={detail} />
        </>
      )}
      {recent.length === 0 && (
        <p className="text-muted">
          Name a workout "{routine.name}" in Hevy, or do these exercises, and its history appears here with your next{' '}
          <Link to="/upload" className={`${buttonLook()} ml-1`}>
            upload
          </Link>
        </p>
      )}
    </>
  )
}

const fill = (sets: number) => (sets >= 4 ? 'var(--sets-4)' : sets === 3 ? 'var(--sets-3)' : 'var(--sets-2)')
const ink = (sets: number) => (sets >= 3 ? 'var(--on-sets-dark)' : '#0b0b0b')

const showLatest = (scroller: HTMLElement | null) => scroller?.scrollTo?.({ left: scroller.scrollWidth })

/** What is always done, what gets skipped and what came or went. */
function Attendance({ detail }: { detail: RoutineDetail }) {
  const workouts = detail.workouts.slice(-12)
  const times = (row: RoutineDetail['attendance'][number]) => row.sets.filter((sets) => sets > 0).length
  const often = detail.attendance.filter((row) => row.planned || times(row) > 1)
  const once = detail.attendance.filter((row) => !often.includes(row))
  return (
    <Card title="What you actually did" note="Working sets each time. Exercises outside the plan are in grey.">
      <div ref={showLatest} className="relative overflow-x-auto">
        <table className="text-sm">
          <caption className="sr-only">Working sets per exercise and workout</caption>
          <thead>
            <tr className="text-muted">
              <th scope="col" className="sticky left-0 bg-card pr-3 text-left font-medium">
                Exercise
              </th>
              {workouts.map((workout) => (
                <th key={workout.id} scope="col" className="min-w-10 px-0.5 pb-1 text-xs font-medium">
                  <Link to="/workouts/$id" params={{ id: workout.id }} className="hover:underline">
                    {formatShortDay(workout.startedAt)}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {often.map((row) => (
              <tr key={row.exercise.id}>
                <th
                  scope="row"
                  className={`sticky left-0 max-w-40 truncate bg-card py-0.5 pr-3 text-left font-normal sm:max-w-64 ${row.planned ? '' : 'text-muted'}`}
                >
                  <LiftLink exercise={row.exercise} />
                </th>
                {row.sets.map((sets, index) => (
                  <td key={index} title={formatDay(workouts[index]!.startedAt)} className="p-0.5">
                    <span
                      className={`flex h-7 items-center justify-center rounded-xs tabular-nums ${sets ? '' : 'bg-well'}`}
                      style={sets ? { background: fill(sets), color: ink(sets) } : undefined}
                    >
                      {sets || <span className="sr-only">none</span>}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {once.length > 0 && (
        <p className="text-sm text-muted">Also, once each: {once.map((row) => row.exercise.name).join(', ')}.</p>
      )}
    </Card>
  )
}
