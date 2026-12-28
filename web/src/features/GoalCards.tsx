import { Link } from '@tanstack/react-router'
import { Plus, Target } from 'lucide-react'
import { useState } from 'react'
import type { Goal } from '../api/generated'
import { Button } from '../components/ui/Button'
import { formatTarget } from '../lib/format'
import { usePerson } from '../lib/person'
import { GoalDialog } from './GoalDialog'
import { firstOfEach, GoalBar, goalName, GoalState } from './GoalParts'
import { formatGoal, type Period, periods, useGoals, useGoalsFor } from './goals'
import { useLifts } from './Improve'
import { LiftLink } from './LiftLink'

const card = '@container flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 sm:px-5'
const heading = 'flex items-center gap-2 text-base font-semibold'

/** For the version without a page: the goals of what is on screen, next to it. */
export function GoalsHere({ subject }: { subject: string }) {
  const person = usePerson()
  const goals = useGoalsFor(subject)
  const [open, setOpen] = useState<{ goal?: Goal; period?: Period } | null>(null)
  if (person) return null
  const free = periods.find(({ value }) => goals.every((goal) => String(goal.months) !== value))?.value
  return (
    <section className={card}>
      <header className="flex items-center justify-between gap-3">
        <h2 className={heading}>
          <Target aria-hidden className="size-5 text-goal" />
          {goals.length > 1 ? 'Goals' : 'Goal'}
        </h2>
        {free && (
          <Button className="px-3 py-1" onClick={() => setOpen({ period: free })}>
            <Plus aria-hidden className="size-4" /> {goals.length === 0 ? 'Set a goal' : 'Add'}
          </Button>
        )}
      </header>
      {goals.length === 0 ? (
        <p className="text-sm text-muted">Pick a weight for 3, 6 or 12 months from now, and the chart shows the way there.</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-1 @2xl:grid-cols-3">
          {goals.map((goal) => (
            <li key={goal.id}>
              <button
                type="button"
                onClick={() => setOpen({ goal })}
                title="Change this goal"
                className="-mx-2 flex w-[calc(100%+1rem)] flex-col gap-1.5 rounded-lg px-2 py-2 text-left hover:bg-well"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <strong className="text-lg font-semibold tabular-nums">{formatGoal(goal)}</strong>
                  <span className="text-sm text-muted">{goal.months} months</span>
                </span>
                <GoalBar goal={goal} />
                <GoalState goal={goal} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <GoalDialog subject={subject} {...open} onClose={() => setOpen(null)} />}
    </section>
  )
}

/** On the Week page, as no other page has them together. One for each lift, the rest is on its own page. */
export function NextGoals() {
  const goals = useGoals().data
  const lifts = useLifts().data ?? []
  const person = usePerson()
  const [adding, setAdding] = useState(false)
  if (person || !goals) return null
  return (
    <section className={card}>
      <header className="flex items-center justify-between gap-3">
        <h2 className={heading}>
          <Target aria-hidden className="size-5 text-goal" />
          Goals
        </h2>
        <Button className="px-3 py-1" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="size-4" /> Add
        </Button>
      </header>
      {goals.length === 0 && <p className="text-sm text-muted">What do you want to lift or weigh in 3, 6 or 12 months?</p>}
      <ul className="flex flex-col gap-4">
        {firstOfEach(goals).map((goal) => {
          const target = lifts.find(({ exercise }) => exercise.id === goal.exercise?.id)?.nextTarget
          return (
            <li key={goal.id} className="flex flex-col gap-1.5">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                {goal.exercise ? (
                  <LiftLink exercise={goal.exercise} className="min-w-0 truncate font-medium" />
                ) : (
                  <Link to="/body-weight" className="font-medium hover:underline">
                    {goalName(goal)}
                  </Link>
                )}
                <strong className="shrink-0 font-semibold tabular-nums">{formatGoal(goal)}</strong>
              </span>
              <GoalBar goal={goal} />
              <GoalState goal={goal} />
              {target && <span className="text-sm">Next time {formatTarget(target)}</span>}
            </li>
          )
        })}
      </ul>
      {adding && <GoalDialog onClose={() => setAdding(false)} />}
    </section>
  )
}
