import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import { setStepGoalMutation } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Field, Input } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { toDay } from '../lib/dates'
import { formatWhole } from '../lib/format'
import { MOST_BENEFIT, useStepsChanged } from './steps'

/** @param goal the one to change, if there is one */
export function StepGoalDialog({ goal, onClose }: { goal?: number | null; onClose: () => void }) {
  const stepsChanged = useStepsChanged()
  const [steps, setSteps] = useState(String(goal ?? MOST_BENEFIT))
  const save = useMutation({
    ...setStepGoalMutation(),
    onSuccess: async () => {
      await stepsChanged()
      onClose()
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ body: { steps: Number(steps), startsOn: toDay(new Date()) } })
  }
  return (
    <Dialog title={goal ? 'Change your daily goal' : 'Set a daily goal'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Steps a day">
          <Input
            type="number"
            inputMode="numeric"
            required
            min={500}
            max={100000}
            step={1}
            value={steps}
            onChange={(event) => setSteps(event.target.value)}
            className="w-32"
          />
        </Field>
        <p className="rounded-lg bg-well px-3 py-2 text-sm text-muted">
          In studies, most of the health benefit is there at about {formatWhole(MOST_BENEFIT)} steps a day.{' '}
          {goal ? 'The new goal counts from today. Days before it keep the goal they had.' : 'Days you fill in from before today count too.'}
        </p>
        {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={save.isPending}>
            Save goal
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
