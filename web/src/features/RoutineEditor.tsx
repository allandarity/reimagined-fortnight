import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import type { ExerciseRef, PlannedSets } from '../api/generated'
import { listExercisesOptions } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Field, Input, Select } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'

export interface PlanLine {
  exercise: Pick<ExerciseRef, 'id' | 'name'>
  sets: number
}

interface Props {
  start: PlanLine[]
  /** A new routine still needs a name. One that exists keeps it, because workouts are recognised by it. */
  startName?: string
  saving: boolean
  error: unknown
  onSave: (exercises: PlannedSets[], name: string) => void
  onCancel: () => void
}

const USUAL_SETS = 3

export function RoutineEditor({ start, startName, saving, error, onSave, onCancel }: Props) {
  const exercises = useQuery(listExercisesOptions()).data ?? []
  const [name, setName] = useState(startName ?? '')
  const [lines, setLines] = useState(start)
  const free = exercises
    .filter((exercise) => !lines.some((line) => line.exercise.id === exercise.id))
    .sort((a, b) => b.lastTrained.localeCompare(a.lastTrained))

  const move = (from: number, to: number) => {
    const next = [...lines]
    next.splice(to, 0, ...next.splice(from, 1))
    setLines(next)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSave(
      lines.map((line) => ({ exerciseId: line.exercise.id, sets: line.sets })),
      name,
    )
  }
  const icon = 'rounded p-2 text-muted hover:bg-well hover:text-ink disabled:opacity-30'
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {startName != null && (
          <Field label="Name">
            <Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="max-w-sm" />
            <span className="text-sm font-normal text-muted">
              Give the workout the same name in Hevy and it counts towards this routine.
            </span>
          </Field>
        )}
        <ol aria-label="Exercises" className="flex flex-col divide-y divide-line">
          {lines.map((line, index) => (
            <li key={line.exercise.id} className="flex items-center gap-1 py-1.5 text-sm sm:gap-2">
              <span className="min-w-0 flex-1 font-medium">{line.exercise.name}</span>
              <Input
                type="number"
                required
                min={1}
                max={20}
                aria-label={`Sets of ${line.exercise.name}`}
                value={line.sets || ''}
                onChange={(event) =>
                  setLines(lines.with(index, { ...line, sets: event.target.valueAsNumber || 0 }))
                }
                className="w-16"
              />
              <span className="text-muted">sets</span>
              <button
                type="button"
                aria-label={`Move ${line.exercise.name} up`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
                className={icon}
              >
                <ArrowUp aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Move ${line.exercise.name} down`}
                disabled={index === lines.length - 1}
                onClick={() => move(index, index + 1)}
                className={icon}
              >
                <ArrowDown aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Take out ${line.exercise.name}`}
                onClick={() => setLines(lines.toSpliced(index, 1))}
                className={icon}
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ol>
        <Field label="Add an exercise">
          <Select
            value=""
            onChange={(event) => {
              const exercise = free.find((each) => each.id === event.target.value)
              if (exercise) setLines([...lines, { exercise, sets: USUAL_SETS }])
            }}
            className="max-w-sm"
          >
            <option value="">Pick one, latest first</option>
            {free.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name}
              </option>
            ))}
          </Select>
        </Field>
        {error != null && <ErrorNotice>{errorText(error)}</ErrorNotice>}
        <div className="flex gap-2">
          <Button type="submit" look="primary" disabled={saving || lines.length === 0}>
            Save routine
          </Button>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Card>
  )
}
