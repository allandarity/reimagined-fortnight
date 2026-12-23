import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ListPlus, Minus, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { errorText } from '../api/errors'
import type { ReviewedExercise, WorkoutReview, WorkoutSummary } from '../api/generated'
import {
  deleteWorkoutMutation,
  getWorkoutOptions,
  listWorkoutsOptions,
} from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { Crumbs } from '../components/ui/Crumbs'
import { Dialog } from '../components/ui/Dialog'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Section } from '../components/ui/Section'
import { ExerciseInWorkout } from '../features/ExerciseInWorkout'
import { ExerciseReview } from '../features/ExerciseReview'
import { useVersion } from '../features/Versions'
import { WeekStrip, workoutName } from '../features/WeekStrip'
import { WorkoutHistory } from '../features/WorkoutHistory'
import { WorkoutOverview } from '../features/WorkoutOverview'
import { addDays, formatWeek, formatWeekday, weekStart } from '../lib/dates'
import { usePerson } from '../lib/person'

interface Props {
  id: string
  /** The exercise to look at, or none for the workout as a whole. */
  exercise?: string
  onExercise: (exercise?: string) => void
  onRemoved: () => void
}

export function WorkoutPage({ id, ...props }: Props) {
  const workout = useQuery({
    ...getWorkoutOptions({ path: { id }, query: { person: usePerson() } }),
    placeholderData: keepPreviousData,
  })
  return <QueryView query={workout}>{(review) => <Workout review={review} {...props} />}</QueryView>
}

const versions = [
  { value: 'steps', label: 'One at a time' },
  { value: 'page', label: 'Everything' },
] as const

function Workout({ review, exercise, onExercise, onRemoved }: { review: WorkoutReview } & Omit<Props, 'id'>) {
  const person = usePerson()
  const workouts = useQuery(listWorkoutsOptions({ query: { person } })).data ?? []
  const [version, versionSwitch] = useVersion('workout', versions)
  const [removing, setRemoving] = useState(false)
  const { summary, routineHistory } = review
  const start = weekStart(summary.startedAt.slice(0, 10))
  const index = workouts.findIndex((workout) => workout.id === summary.id)
  const inWeek = workouts.filter((workout) => weekStart(workout.startedAt.slice(0, 10)) === start)
  const notes = [workoutName(summary) !== summary.title && summary.title, review.description].filter(Boolean)
  return (
    <>
      {versionSwitch}
      <div className="flex flex-col gap-3">
        <Crumbs>
          <Link to="/" search={{ week: start }}>
            Week {formatWeek(start, addDays(start, 6))}
          </Link>
          {formatWeekday(summary.startedAt)}
        </Crumbs>
        <PageHeader
          title={workoutName(summary)}
          note={
            <>
              {formatWeekday(summary.startedAt)}
              {notes.length > 0 && <span className="block text-sm whitespace-pre-line">{notes.join(' · ')}</span>}
              {summary.routineMatched && (
                <span className="block text-sm">Recognised as this routine by its exercises.</span>
              )}
            </>
          }
          actions={
            <>
              <Step workout={workouts[index - 1]} label="Workout before" icon={<ChevronLeft aria-hidden className="size-4" />} />
              <Step workout={workouts[index + 1]} label="Workout after" icon={<ChevronRight aria-hidden className="size-4" />} />
              {!person && !summary.routine && (
                <Link to="/routines/new" search={{ from: summary.id }} className={buttonLook()}>
                  <ListPlus aria-hidden className="size-4" />
                  Save as routine
                </Link>
              )}
              {!person && (
                <Button aria-label="Remove this workout" onClick={() => setRemoving(true)}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              )}
            </>
          }
        />
      </div>
      {removing && <RemoveWorkout id={summary.id} onClose={() => setRemoving(false)} onRemoved={onRemoved} />}
      <WeekStrip start={start} workouts={inWeek.length > 0 ? inWeek : [summary]} current={summary.id} />
      {version === 'steps' ? (
        <OneAtATime review={review} exercise={exercise} onExercise={onExercise} />
      ) : (
        <>
          <WorkoutOverview review={review} />
          <Section title="Exercises">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {review.exercises.map((reviewed) => (
                <ExerciseReview key={reviewed.exercise.id} reviewed={reviewed} />
              ))}
            </div>
          </Section>
        </>
      )}
      {routineHistory.length > 1 && summary.routine && (version === 'page' || !exercise) && (
        <Section
          title={`${summary.routine.name} over time`}
          note={
            <>
              The last {routineHistory.length} times. Pick a column to open that workout, or see{' '}
              <Link to="/routines/$id" params={{ id: summary.routine.id }} className="underline">
                the routine
              </Link>
              .
            </>
          }
        >
          <WorkoutHistory workouts={routineHistory} current={summary.id} />
        </Section>
      )}
    </>
  )
}

function Step({ workout, label, icon }: { workout?: WorkoutSummary; label: string; icon: ReactNode }) {
  if (!workout) {
    return (
      <Button disabled aria-label={label}>
        {icon}
      </Button>
    )
  }
  return (
    <Link
      to="/workouts/$id"
      params={{ id: workout.id }}
      aria-label={label}
      title={`${workoutName(workout)}, ${formatWeekday(workout.startedAt)}`}
      className={buttonLook()}
    >
      {icon}
    </Link>
  )
}

const verdictIcons = {
  UP: <ArrowUp aria-label="up" className="size-4 text-accent" />,
  SAME: <Minus aria-label="level" className="size-4 text-muted" />,
  DOWN: <ArrowDown aria-label="down" className="size-4 text-down" />,
  FIRST: null,
}

/** The exercises beside what is known about the one that is picked. */
function OneAtATime({ review, exercise, onExercise }: { review: WorkoutReview } & Pick<Props, 'exercise' | 'onExercise'>) {
  const { exercises } = review
  const index = exercises.findIndex((reviewed) => reviewed.exercise.id === exercise)
  const reviewed: ReviewedExercise | undefined = exercises[index]
  const item =
    'flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-well aria-[current=true]:bg-well aria-[current=true]:font-semibold max-lg:w-auto max-lg:border max-lg:border-line max-lg:whitespace-nowrap'
  const step = (to: ReviewedExercise | undefined, label: string) =>
    to && (
      <Button onClick={() => onExercise(to.exercise.id)} className="min-w-0">
        <span className="truncate">
          {label}: {to.exercise.name}
        </span>
      </Button>
    )
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
      <nav aria-label="Exercises in this workout" className="relative min-w-0 lg:sticky lg:top-4">
        <ul className="flex gap-1 max-lg:overflow-x-auto max-lg:pb-1 lg:flex-col">
          <li>
            <button type="button" aria-current={!reviewed} onClick={() => onExercise()} className={item}>
              Whole workout
            </button>
          </li>
          {exercises.map(({ exercise: { id, name }, comparison }) => (
            <li key={id}>
              <button type="button" aria-current={id === exercise} ref={id === exercise ? intoRow : undefined} onClick={() => onExercise(id)} className={item}>
                <span className="lg:min-w-0 lg:truncate">{name}</span>
                {comparison.topSet && verdictIcons[comparison.verdict]}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-col gap-6">
        {reviewed ? (
          <ExerciseInWorkout key={reviewed.exercise.id} reviewed={reviewed} workoutId={review.summary.id} />
        ) : (
          <WorkoutOverview review={review} />
        )}
        <div className="flex flex-wrap justify-between gap-3">
          {step(exercises[index - 1], 'Before') || <span />}
          {step(exercises[index + 1], index < 0 ? 'Start with' : 'Next')}
        </div>
      </div>
    </div>
  )
}

/** On a phone the exercises are a row that scrolls, and the picked one may be off screen. */
function intoRow(button: HTMLElement | null) {
  const row = button?.closest('ul')
  if (button && row) row.scrollLeft = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2
}

function RemoveWorkout({ id, onClose, onRemoved }: { id: string; onClose: () => void; onRemoved: () => void }) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    ...deleteWorkoutMutation(),
    onSuccess: async () => {
      // Leave first: this page would otherwise ask for the workout that is gone
      onRemoved()
      queryClient.removeQueries({ queryKey: getWorkoutOptions({ path: { id } }).queryKey })
      await queryClient.invalidateQueries()
    },
  })
  return (
    <Dialog title="Remove this workout?" onClose={onClose}>
      <p className="text-sm text-muted">
        It no longer counts towards your records and trends. Delete it in Hevy too, or it comes back with your next
        upload.
      </p>
      {remove.isError && <ErrorNotice>{errorText(remove.error)}</ErrorNotice>}
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Keep it</Button>
        <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate({ path: { id } })}>
          Remove workout
        </Button>
      </div>
    </Dialog>
  )
}
