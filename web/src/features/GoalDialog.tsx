import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Target } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import type { Goal, LiftStatus } from '../api/generated'
import { deleteGoalMutation, setGoalMutation } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Choice } from '../components/ui/Choice'
import { Dialog } from '../components/ui/Dialog'
import { Field, Input, Select } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { toDay } from '../lib/dates'
import { formatEstimate, formatPercent, formatWeight, formatWeightChange } from '../lib/format'
import { usePerson } from '../lib/person'
import { changePercent, estimateOneRepMax } from '../lib/stats'
import { BODY_WEIGHT, formatGoal, type Period, periods, subjectOf, useGoalsChanged, useGoalsFor } from './goals'
import { useGoalVersion } from './GoalVersions'
import { useLifts } from './Improve'
import { useOwnWeights } from './WeightDue'

interface Props {
  /** The exercise it is for, or BODY_WEIGHT. Left out, people pick one. */
  subject?: string
  /** The one to change. */
  goal?: Goal
  period?: Period
  onClose: () => void
}

/** On a chart, for the versions with a page for goals. Leads there once there is one. Not on a friend's pages. */
export function GoalButton({ subject }: { subject: string }) {
  const person = usePerson()
  const [version] = useGoalVersion()
  const goal = useGoalsFor(subject)[0]
  const [open, setOpen] = useState(false)
  if (person || version === 'charts') return null
  if (goal) {
    return (
      <Link to="/goals" search={{ view: version === 'board' ? goal.id : subject }} className="text-sm font-medium hover:underline">
        See your goal
      </Link>
    )
  }
  return (
    <>
      <Button onClick={() => setOpen(true)} className="px-3 py-1">
        <Target aria-hidden className="size-4" />
        Set a goal
      </Button>
      {open && <GoalDialog subject={subject} onClose={() => setOpen(false)} />}
    </>
  )
}

export function GoalDialog({ subject: fixed, goal, period = '3', onClose }: Props) {
  const lifts = useLifts().data ?? []
  const weights = useOwnWeights().data?.entries ?? []
  const today = toDay(new Date())
  // The lifts can still be on their way, so what nobody chose or typed yet follows them
  const [chosen, setChosen] = useState(goal ? subjectOf(goal) : fixed)
  const subject = chosen ?? lifts[0]?.exercise.id ?? BODY_WEIGHT
  const lift = lifts.find(({ exercise }) => exercise.id === subject)
  const isLift = subject !== BODY_WEIGHT
  const now = (isLift ? lift?.currentE1rmKg : weights.at(-1)?.trendKg) ?? undefined
  const [typed, setDraft] = useState(goal && { weight: String(goal.weightKg), reps: String(goal.reps ?? '') })
  const draft = typed ?? suggest(lift)
  const [months, setMonths] = useState<Period>(goal ? (String(goal.months) as Period) : period)
  const [startsOn, setStartsOn] = useState(goal?.startsOn ?? today)
  const changed = useGoalsChanged()
  const done = async () => {
    await changed()
    onClose()
  }
  const save = useMutation({ ...setGoalMutation(), onSuccess: done })
  const remove = useMutation({ ...deleteGoalMutation(), onSuccess: done })
  const weightKg = Number(draft.weight)
  const reps = isLift ? Number(draft.reps) : undefined
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ body: { ...(isLift && { exerciseId: subject, reps }), weightKg, months: Number(months), startsOn } })
  }
  const pick = (id: string) => {
    setChosen(id)
    setDraft(undefined)
  }
  const name = isLift ? (goal?.exercise?.name ?? lift?.exercise.name) : 'Body weight'
  const error = save.error ?? remove.error
  return (
    <Dialog title={goal ? 'Change this goal' : 'Set a goal'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {fixed || goal ? (
          name && <p className="-mt-3 text-muted">{name}</p>
        ) : (
          <Field label="For">
            <Select value={subject} onChange={(event) => pick(event.target.value)}>
              <option value={BODY_WEIGHT}>Body weight</option>
              {lifts.map(({ exercise }) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap gap-3">
          <Field label="Weight in kg">
            <Input
              type="number"
              inputMode="decimal"
              required
              min={0.25}
              max={1000}
              step={0.05}
              value={draft.weight}
              onChange={(event) => setDraft({ ...draft, weight: event.target.value })}
              className="w-28"
            />
          </Field>
          {isLift && (
            <Field label="Reps, up to 12">
              <Input
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={12}
                value={draft.reps}
                onChange={(event) => setDraft({ ...draft, reps: event.target.value })}
                className="w-28"
              />
            </Field>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Within</span>
          <Choice label="Within" options={periods} value={months} onChange={setMonths} />
        </div>
        <Field label="Counting from">
          <Input
            type="date"
            required
            min={yearBefore(today)}
            max={today}
            value={startsOn}
            onChange={(event) => setStartsOn(event.target.value)}
            className="w-44"
          />
        </Field>
        {weightKg > 0 && now != null && (
          <p className="rounded-lg bg-well px-3 py-2 text-sm text-muted">
            {isLift ? sizeOfLift({ weightKg, reps }, now) : sizeOfWeight(weightKg, now, Number(months))}
          </p>
        )}
        {error && <ErrorNotice>{errorText(error)}</ErrorNotice>}
        <div className="flex justify-end gap-2">
          {goal && (
            <Button className="mr-auto" disabled={remove.isPending} onClick={() => remove.mutate({ path: { id: goal.id } })}>
              Remove
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={save.isPending}>
            Save goal
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

const yearBefore = (day: string) => `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`

/** What about one in four lifts gains in 3 to 12 months, and one in ten. From one person's log, see docs/research.md. */
const GOOD_PERCENT = 8
const RARE_PERCENT = 18
const PLATE = 2.5

/** Something to start from: a good step up, for the reps someone is at now. */
function suggest(lift?: LiftStatus) {
  if (!lift?.currentE1rmKg) return { weight: '', reps: lift ? '5' : '' }
  const reps = Math.min(12, Math.max(1, ...(lift.nextTarget?.lastSets ?? []).map((set) => set.reps ?? 1)))
  const worthOne = estimateOneRepMax({ weightKg: 1, reps }) ?? 1
  const weight = (lift.currentE1rmKg * (1 + GOOD_PERCENT / 100)) / worthOne
  return { weight: String(Math.round(weight / PLATE) * PLATE), reps: String(reps) }
}

function sizeOfLift(goal: Pick<Goal, 'weightKg' | 'reps'>, now: number) {
  const worth = estimateOneRepMax(goal)
  if (!worth) return 'There is no estimate for more than 12 reps.'
  const percent = changePercent(worth, now) ?? 0
  if (percent <= 0) return `Your numbers say you can do ${formatGoal(goal)} already. Pick more weight or reps.`
  const size = `That is ${formatPercent(percent)} on where you are now (estimated 1RM ${formatEstimate(now)}).`
  if (percent <= GOOD_PERCENT) return `${size} A good step: about one in four lifts gains ${GOOD_PERCENT}% in that time.`
  if (percent <= RARE_PERCENT) return `${size} That is a lot: about one in ten lifts gains ${RARE_PERCENT}% in that time.`
  return `${size} Fewer than one in ten lifts gains that much in that time, so set a smaller goal on the way.`
}

/** The same limits as the tips on the Weight page. */
function sizeOfWeight(goal: number, now: number, months: number) {
  const change = (goal - now) / ((months * 52) / 12)
  const percent = (change / now) * 100
  const size = `From ${formatEstimate(now)} that is ${formatWeightChange(change)} a week.`
  if (percent < -1) return `${size} Under 1% of your weight (${formatWeight(Math.round(now) / 100)}) makes it easier to keep muscle.`
  if (percent > 0.5) return `${size} Past about 0.5% of your weight more of it tends to be fat.`
  return size
}
