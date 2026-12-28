import { Footprints } from 'lucide-react'
import { errorText } from '../api/errors'
import { Button } from '../components/ui/Button'
import { ErrorNotice } from '../components/ui/Notice'
import { addDays, formatWeekday, toDay } from '../lib/dates'
import { usePerson } from '../lib/person'
import { skipUntil, useSkipped } from '../lib/skip'
import { Reminder } from './Reminder'
import { useSteps } from './steps'
import { StepsInput, useStepsInput } from './StepsForm'

/** Asks for the steps of yesterday, as a day has to be over to count them. Whoever never filled any in isn't reminded to start. */
export function StepsDue() {
  const person = usePerson()
  const days = useSteps().data?.days
  const skipped = useSkipped('steps')
  const today = toDay(new Date())
  const yesterday = addDays(today, -1)
  const { save, submit, input } = useStepsInput(yesterday)
  if (person || skipped || !days?.[0] || days[0].date >= yesterday || days.some(({ date }) => date === yesterday)) return null
  return (
    <Reminder icon={Footprints} title="How many steps yesterday?" note={`${formatWeekday(yesterday)} isn't filled in yet.`}>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <Button onClick={() => skipUntil('steps', addDays(today, 1))}>Skip</Button>
        <StepsInput aria-label="Steps yesterday" placeholder="steps" className="w-24" {...input} />
        <Button type="submit" look="primary" disabled={save.isPending}>
          Save
        </Button>
      </form>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </Reminder>
  )
}
