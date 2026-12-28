import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Scale } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import {
  getBodyWeightsOptions,
  getGoalsQueryKey,
  getPhotosQueryKey,
  recordBodyWeightMutation,
} from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { addDays, formatShortDay, toDay } from '../lib/dates'
import { formatWeight } from '../lib/format'
import { usePerson } from '../lib/person'
import { skipUntil, useSkipped } from '../lib/skip'
import { Reminder } from './Reminder'

/** Call it after a weigh-in changed. Photos show the weight of their day, and a goal can be about it. */
export function useWeightsChanged() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [getBodyWeightsOptions().queryKey, getPhotosQueryKey(), getGoalsQueryKey()].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}

/** Your own, or nothing while you look at a friend. */
export function useOwnWeights() {
  const person = usePerson()
  const own = useQuery({ ...getBodyWeightsOptions(), enabled: !person })
  // A query that is switched off still has what was loaded before, and that is yours and not your friend's
  return person ? ({ ...own, data: undefined } as typeof own) : own
}

/** Asks for the weight of today until it is in. Whoever never weighed in isn't reminded to start. */
export function WeightDue() {
  const person = usePerson()
  const last = useOwnWeights().data?.entries.at(-1)
  const skipped = useSkipped('weight')
  const today = toDay(new Date())
  const [weight, setWeight] = useState('')
  const save = useMutation({ ...recordBodyWeightMutation(), onSuccess: useWeightsChanged() })
  if (person || skipped || !last || last.date >= today) return null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ path: { date: today }, body: { weightKg: Number(weight) } })
  }
  return (
    <Reminder
      icon={Scale}
      title="No weight yet today."
      note={`The last was ${formatWeight(last.weightKg)} on ${formatShortDay(last.date)}.`}
    >
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <Button onClick={() => skipUntil('weight', addDays(today, 1))}>Not today</Button>
        <Input
          type="number"
          inputMode="decimal"
          aria-label="Weight in kg"
          required
          min={20}
          max={400}
          step={0.05}
          value={weight}
          placeholder="kg"
          onChange={(event) => setWeight(event.target.value)}
          className="w-22"
        />
        <Button type="submit" look="primary" disabled={save.isPending}>
          Save
        </Button>
      </form>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </Reminder>
  )
}
