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
import { MiniBars } from '../components/charts/MiniBars'
import { Button, buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Cockpit, type Tile, WithRail } from '../components/ui/Cockpit'
import { Crumbs } from '../components/ui/Crumbs'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Improve, liftTips, useLifts } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { PlanRows } from '../features/PlanRows'
import { RoutineEditor } from '../features/RoutineEditor'
import { VolumeChange } from '../features/VolumeAgainst'
import { formatBeaten } from '../features/WhatWorks'
import { WorkoutChart, type WorkoutMeasure, workoutShape } from '../features/WorkoutHistory'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean, sum } from '../lib/stats'

const RECENT = 6
const HISTORY = 26

export function RoutinePage({ id, onGone }: { id: string; onGone: () => void }) {
  const routine = useQuery(getRoutineOptions({ path: { id }, query: { person: usePerson() } }))
  const lifts = useLifts()
  return (
    <QueryView query={routine} waitFor={[lifts]}>
      {(detail) => <Routine detail={detail} onGone={onGone} />}
    </QueryView>
  )
}

function Routine({ detail, onGone }: { detail: RoutineDetail; onGone: () => void }) {
  const person = usePerson()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const { routine } = detail
  const recent = detail.workouts.slice(-RECENT)
  const planned = new Set(routine.exercises.map(({ exercise }) => exercise.id))
  const lifts = useLifts().data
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
        <WithRail rail={lifts && <Improve tips={liftTips(lifts.filter((lift) => planned.has(lift.exercise.id)))} />}>
          <Cockpit
            label="About this routine"
            tiles={[
              {
                key: 'plan',
                label: 'The plan',
                value: plural(routine.exercises.length, 'exercise'),
                context: plural(sum(routine.exercises.map(({ sets }) => sets)), 'set'),
                content: (
                  <Card title="The plan" help="Targets build on the last time you did each exercise, in any workout.">
                    <PlanRows label="The plan" exercises={routine.exercises} />
                  </Card>
                ),
              },
              ...(recent.length > 0 ? results(detail, recent) : []),
            ]}
          />
        </WithRail>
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

/** What came of it, as averages over the last times. */
function results(detail: RoutineDetail, recent: RoutineDetail['workouts']): Tile[] {
  const { routine } = detail
  const history = detail.workouts.slice(-HISTORY)
  const average = (of: (workout: RoutineDetail['workouts'][number]) => number) => mean(recent.map(of))
  const shape = (measure: WorkoutMeasure) => <MiniBars values={workoutShape(history, measure)} />
  const last = recent.at(-1)!
  const times = recent.length === 1 ? 'the one time' : `the last ${recent.length} times`
  return [
    {
      key: 'lifts',
      label: 'Lifts up on last time',
      value: formatBeaten(recent),
      context: times,
      shape: shape('lifts'),
      content: <WorkoutChart measure="lifts" workouts={history} />,
    },
    {
      key: 'volume',
      label: 'Volume',
      value: formatVolume(average((each) => each.volumeKg)),
      context: (
        <>
          last time {formatVolume(last.volumeKg)} <VolumeChange now={last.volumeKg} before={average((each) => each.volumeKg)} />
        </>
      ),
      shape: shape('volume'),
      content: <WorkoutChart measure="volume" workouts={history} />,
    },
    {
      key: 'sets',
      label: 'Working sets',
      value: formatWhole(average((each) => each.workingSets)),
      context: times,
      shape: shape('sets'),
      content: <WorkoutChart measure="sets" workouts={history} />,
    },
    {
      key: 'time',
      label: 'Duration',
      value: formatDuration(Math.round(average((each) => each.minutes))),
      context: times,
      shape: shape('time'),
      content: <WorkoutChart measure="time" workouts={history} />,
    },
    {
      key: 'done',
      label: 'How often',
      value: routine.daysBetween == null ? '–' : routine.daysBetween === 1 ? 'Every day' : `Every ${routine.daysBetween} days`,
      context: routine.lastDone && `last on ${formatDay(routine.lastDone)}`,
      content: (
        <>
          <Attendance detail={detail} />
          <Link to="/workouts" search={{ routine: routine.id }} className={`self-start ${buttonLook()}`}>
            All {detail.workouts.length} as a list
          </Link>
        </>
      ),
    },
  ]
}

const measures = [
  { value: 'volume', label: 'Volume' },
  { value: 'sets', label: 'Sets' },
] as const
type Measure = (typeof measures)[number]['value']

/** One time of one exercise, and how dark it is from 2 to 4. Undefined when it was left out. */
function cellOf(row: RoutineDetail['attendance'][number], index: number, measure: Measure) {
  const sets = row.sets[index]!
  if (sets === 0) return undefined
  if (measure === 'sets') return { text: formatWhole(sets), shade: sets }
  const volume = row.volumesKg[index]!
  // Without weight there is no volume, but it was done
  if (volume === 0) return { text: plural(sets, 'set'), shade: 2 }
  // Volumes differ too much between exercises for one scale, so each row is shaded against its own best
  const share = volume / Math.max(...row.volumesKg)
  return { text: formatWhole(volume), shade: share >= 0.95 ? 4 : share >= 0.8 ? 3 : 2 }
}

const fill = (shade: number) => (shade >= 4 ? 'var(--sets-4)' : shade === 3 ? 'var(--sets-3)' : 'var(--sets-2)')
const ink = (shade: number) => (shade >= 3 ? 'var(--on-sets-dark)' : '#0b0b0b')

const showLatest = (scroller: HTMLElement | null) => scroller?.scrollTo?.({ left: scroller.scrollWidth })

/** What is always done, what gets skipped, what came or went, and how much of it. */
function Attendance({ detail }: { detail: RoutineDetail }) {
  const [measure, setMeasure] = useState<Measure>('volume')
  const workouts = detail.workouts.slice(-12)
  const times = (row: RoutineDetail['attendance'][number]) => row.sets.filter((sets) => sets > 0).length
  const often = detail.attendance.filter((row) => row.planned || times(row) > 1)
  const once = detail.attendance.filter((row) => !often.includes(row))
  return (
    <Card
      title="What you actually did"
      help={`${measure === 'volume' ? 'Volume in kg each time, darkest near the most of that exercise.' : 'Working sets each time.'} Exercises outside the plan are in grey.`}
      actions={<Choice label="Show" options={measures} value={measure} onChange={setMeasure} />}
    >
      <div ref={showLatest} className="relative overflow-x-auto">
        <table className="text-sm">
          <caption className="sr-only">{measure === 'volume' ? 'Volume' : 'Working sets'} per exercise and workout</caption>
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
                {workouts.map((workout, index) => {
                  const cell = cellOf(row, index, measure)
                  return (
                    <td key={workout.id} title={formatDay(workout.startedAt)} className="p-0.5">
                      <span
                        className={`flex h-7 items-center justify-center rounded-xs px-1.5 whitespace-nowrap tabular-nums ${cell ? '' : 'bg-well'}`}
                        style={cell && { background: fill(cell.shade), color: ink(cell.shade) }}
                      >
                        {cell ? cell.text : <span className="sr-only">none</span>}
                      </span>
                    </td>
                  )
                })}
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
