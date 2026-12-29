import { useMutation, useQueryClient } from '@tanstack/react-query'
import { errorText } from '../api/errors'
import type { Exercise, NextTarget, RepRange } from '../api/generated'
import { updateExerciseSettingsMutation } from '../api/generated/@tanstack/react-query.gen'
import { Choice } from '../components/ui/Choice'
import { ErrorNotice } from '../components/ui/Notice'
import { usePerson } from '../lib/person'

// How many reps to build up in before the weight goes up. See docs/research.md
const SIZE: RepRange = { min: 8, max: 12 }
const STRENGTH: RepRange = { min: 5, max: 8 }

const nameOf = ({ min, max }: RepRange) => `${min}–${max}`

/** What to train this exercise for. Every target follows from it, so they all change right away. Only for your own exercises. */
export function SizeOrStrength({ exercise, target }: { exercise: Exercise; target?: NextTarget }) {
  const person = usePerson()
  const queryClient = useQueryClient()
  const save = useMutation({ ...updateExerciseSettingsMutation(), onSuccess: () => queryClient.invalidateQueries() })
  if (person || !target) return null
  const { repRange: current, customRange } = target
  const picked = (save.isPending && save.variables.body.repRange) || current
  const options = [
    { value: nameOf(SIZE), label: `Size, ${nameOf(SIZE)} reps`, range: SIZE },
    { value: nameOf(STRENGTH), label: `Strength, ${nameOf(STRENGTH)} reps`, range: STRENGTH },
  ]
  // Recent sets or "Muscles and reps" can lead to another range
  if (!options.some(({ value }) => value === nameOf(picked))) {
    options.push({ value: nameOf(picked), label: `${nameOf(picked)} reps`, range: picked })
  }
  const pick = (name: string) => {
    if (save.isPending || (customRange && name === nameOf(current))) return
    const { primaryMuscle, secondaryMuscles } = exercise
    const { range: repRange } = options.find(({ value }) => value === name)!
    save.mutate({ path: { id: exercise.id }, body: { primaryMuscle, secondaryMuscles, repRange } })
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Choice label="Size or strength" options={options} value={nameOf(picked)} onChange={pick} />
      <p className="text-sm text-muted">
        More weight once a set gets {picked.max} reps.
        {nameOf(picked) === nameOf(STRENGTH) && ' Heavier sets are better for strength.'}
        {!customRange && !save.isPending && ' This follows your recent sets until you pick one.'}
      </p>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </div>
  )
}
