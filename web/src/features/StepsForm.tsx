import { useMutation } from '@tanstack/react-query'
import type { ComponentProps, FormEvent } from 'react'
import { useState } from 'react'
import { recordStepsMutation } from '../api/generated/@tanstack/react-query.gen'
import { Input } from '../components/ui/Field'
import { useStepsChanged } from './steps'

/** The number of a day and saving it, for the Steps page and the reminder. */
export function useStepsInput(date: string) {
  const stepsChanged = useStepsChanged()
  const [steps, setSteps] = useState('')
  const save = useMutation({
    ...recordStepsMutation(),
    onSuccess: async () => {
      setSteps('')
      await stepsChanged()
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ path: { date }, body: { steps: Number(steps) } })
  }
  return { save, submit, input: { value: steps, onChange: (event) => setSteps(event.target.value) } satisfies ComponentProps<'input'> }
}

export const StepsInput = (props: ComponentProps<'input'>) => (
  <Input type="number" inputMode="numeric" required min={0} max={200000} step={1} {...props} />
)
