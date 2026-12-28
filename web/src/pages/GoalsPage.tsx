import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Goal } from '../api/generated'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Cockpit, WithRail } from '../components/ui/Cockpit'
import { EmptyState } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { GoalChart } from '../features/GoalChart'
import { GoalDialog } from '../features/GoalDialog'
import { firstOfEach, GoalBar, goalName, GoalRing, goalTips } from '../features/GoalParts'
import { describeGoal, describePace, formatAt, formatGoal, nextOf, subjectOf, useGoals } from '../features/goals'
import { Improve, useLifts } from '../features/Improve'
import { NextTargetLine } from '../features/NextTargetLine'
import { useOwnWeights } from '../features/WeightDue'
import { formatDay, formatShortDay } from '../lib/dates'
import { usePerson } from '../lib/person'

/** What to set or change, and nothing when no dialog is open. */
type Editing = { goal?: Goal } | null

export function GoalsPage() {
  const person = usePerson()
  const goals = useGoals()
  const [editing, setEditing] = useState<Editing>(null)
  const waitFor = [useLifts(), useOwnWeights()]
  const add = (
    <Button look="primary" onClick={() => setEditing({})}>
      <Plus aria-hidden className="size-4" /> Set a goal
    </Button>
  )
  return (
    <>
      <PageHeader
        title="Goals"
        note={person ? undefined : 'What you want to lift or weigh in 3, 6 or 12 months. Friends see them too, except for body weight.'}
        actions={!person && add}
      />
      <QueryView query={goals} waitFor={waitFor}>
        {(all) =>
          all.length === 0 && person ? (
            <p className="text-muted">No goals yet.</p>
          ) : all.length === 0 ? (
            <EmptyState title="Where do you want to be in a year?" action={add}>
              Pick a lift or your body weight, a number and 3, 6 or 12 months. Here you then see how far you are and what an even pace
              would be, and your charts show the goal.
            </EmptyState>
          ) : (
            <Board goals={all} onEdit={setEditing} />
          )
        }
      </QueryView>
      {editing && <GoalDialog {...editing} onClose={() => setEditing(null)} />}
    </>
  )
}

interface Props {
  goals: Goal[]
  onEdit: (editing: Editing) => void
}

/**
 * A tile for each lift and for body weight, with the goal that is due first. Behind it are all of its goals, with what to do beside them.
 * The chart is under both, as it needs the width.
 */
function Board({ goals, onEdit }: Props) {
  const lifts = useLifts().data ?? []
  const weights = useOwnWeights().data
  const inOrder = goals.toSorted((a, b) => a.dueOn.localeCompare(b.dueOn))
  const subjects = [...Map.groupBy(inOrder, subjectOf)]
    .map(([subject, own]) => ({ subject, own, next: nextOf(own) ?? own.at(-1)! }))
    .toSorted((a, b) => Number(!!a.next.reachedOn) - Number(!!b.next.reachedOn) || a.next.dueOn.localeCompare(b.next.dueOn))
  return (
    <Cockpit
      label="Your goals"
      tiles={subjects.map(({ subject, own, next }) => {
        const target = lifts.find(({ exercise }) => exercise.id === subject)?.nextTarget
        // The next target says it for the one on screen
        const others = firstOfEach(goals).filter((goal) => !target || subjectOf(goal) !== subject)
        const tips = goalTips(others, lifts, weights?.weeklyChangeKg)
        return {
          key: subject,
          label: goalName(next),
          value: formatGoal(next),
          context: (
            <>
              {describeGoal(next).left}
              {own.slice(own.indexOf(next) + 1).map((goal) => (
                <span key={goal.id} className="block">
                  then {formatGoal(goal)} by {formatShortDay(goal.dueOn)}
                </span>
              ))}
            </>
          ),
          shape: <GoalRing goal={next} />,
          content: (
            <>
              <WithRail
                rail={
                  <>
                    {target && <NextTargetLine target={target} />}
                    {tips.length > 0 && <Improve title={target ? 'Your other goals' : 'What to do for your goals'} tips={tips} />}
                  </>
                }
              >
                <Card
                  title={goalName(next)}
                  help={
                    <>
                      An even pace is a straight line from where you started to your goal, and the mark on the bar is where it would be
                      today.{' '}
                      {next.exercise
                        ? 'Where you are is what the best of your last four sessions is worth for the reps of the goal, whatever reps you did.'
                        : 'Where you are is the trend, as a single day swings with food and water.'}
                    </>
                  }
                >
                  <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-x-8 gap-y-6">
                    {own.map((goal) => (
                      <GoalRow key={goal.id} goal={goal} onChange={() => onEdit({ goal })} />
                    ))}
                  </ul>
                </Card>
              </WithRail>
              <GoalChart exercise={next.exercise?.id} />
            </>
          ),
        }
      })}
    />
  )
}

function GoalRow({ goal, onChange }: { goal: Goal; onChange: () => void }) {
  const person = usePerson()
  const started = formatAt(goal, goal.startKg)
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <strong className="text-xl font-semibold">{formatGoal(goal)}</strong>
          <span className="text-sm text-muted">by {formatDay(goal.dueOn)}</span>
        </span>
        {!person && (
          <Button className="px-3 py-1" onClick={onChange}>
            Change <span className="sr-only">{formatGoal(goal)}</span>
          </Button>
        )}
      </div>
      <GoalBar goal={goal} />
      <div className="flex flex-col text-sm text-muted">
        <span>
          Started {started && `at ${started} `}on {formatDay(goal.startsOn)}
        </span>
        <span>{describeGoal(goal).left}</span>
      </div>
      <p className="text-sm empty:hidden">{describePace(goal)}</p>
    </li>
  )
}
