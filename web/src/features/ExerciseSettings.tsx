import { useMutation, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import type { Exercise, MuscleGroup } from '../api/generated'
import { updateExerciseSettingsMutation } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Choice } from '../components/ui/Choice'
import { Dialog } from '../components/ui/Dialog'
import { Field, Input, Select } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { muscleName, muscles } from '../lib/format'
import { usePerson } from '../lib/person'

/** Only for your own exercises. */
export function SettingsButton({ exercise }: { exercise: Exercise }) {
  const person = usePerson()
  const [editing, setEditing] = useState(false)
  if (person) return null
  return (
    <>
      <Button onClick={() => setEditing(true)}>
        <SlidersHorizontal aria-hidden className="size-4" />
        Muscles and reps
      </Button>
      {editing && <ExerciseSettings exercise={exercise} onClose={() => setEditing(false)} />}
    </>
  )
}

function ExerciseSettings({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [primary, setPrimary] = useState(exercise.primaryMuscle)
  const [secondary, setSecondary] = useState(exercise.secondaryMuscles)
  const [rangeMode, setRangeMode] = useState<'auto' | 'custom'>(exercise.customRepRange ? 'custom' : 'auto')
  const [range, setRange] = useState(exercise.customRepRange ?? { min: 8, max: 12 })
  const save = useMutation({
    ...updateExerciseSettingsMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      onClose()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({
      path: { id: exercise.id },
      body: {
        primaryMuscle: primary,
        secondaryMuscles: secondary.filter((muscle) => muscle !== primary),
        ...(rangeMode === 'custom' && { repRange: range }),
      },
    })
  }

  const toggle = (muscle: MuscleGroup) =>
    setSecondary(secondary.includes(muscle) ? secondary.filter((other) => other !== muscle) : [...secondary, muscle])

  return (
    <Dialog title={exercise.name} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Main muscle (counts as a full set)">
          <Select value={primary} onChange={(event) => setPrimary(event.target.value as MuscleGroup)}>
            {muscles.map((muscle) => (
              <option key={muscle} value={muscle}>
                {muscleName(muscle)}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Assisting muscles (half a set each)</legend>
          <div className="flex flex-wrap gap-1.5">
            {muscles
              .filter((muscle) => muscle !== primary && muscle !== 'CARDIO' && muscle !== 'OTHER')
              .map((muscle) => (
                <button
                  key={muscle}
                  type="button"
                  aria-pressed={secondary.includes(muscle)}
                  onClick={() => toggle(muscle)}
                  className="rounded-md border border-line px-2.5 py-1 text-sm text-muted hover:border-muted aria-pressed:border-accent aria-pressed:text-ink"
                >
                  {muscleName(muscle)}
                </button>
              ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Rep range to build up in</span>
          <Choice
            label="Rep range"
            value={rangeMode}
            onChange={setRangeMode}
            options={[
              { value: 'auto', label: 'From my recent sets' },
              { value: 'custom', label: 'My own' },
            ]}
          />
          {rangeMode === 'custom' && (
            <div className="flex gap-3">
              {(['min', 'max'] as const).map((end) => (
                <Field key={end} label={end === 'min' ? 'From' : 'To'}>
                  <Input
                    type="number"
                    required
                    min={end === 'min' ? 1 : range.min}
                    max={50}
                    value={range[end] || ''}
                    onChange={(event) => setRange({ ...range, [end]: event.target.valueAsNumber || 0 })}
                    className="w-24"
                  />
                </Field>
              ))}
            </div>
          )}
        </div>
        {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
