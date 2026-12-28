import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Goal } from '../api/generated'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Cockpit, WithRail } from '../components/ui/Cockpit'
import { EmptyState } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Stat, StatRow } from '../components/ui/Stat'
import { GoalChart } from '../features/GoalChart'
import { GoalDialog } from '../features/GoalDialog'
import { firstOfEach, GoalBar, GoalBarLegend, goalName, GoalRing, GoalState, goalTips } from '../features/GoalParts'
import { BODY_WEIGHT, describeGoal, formatAt, formatGoal, type Period, periods, subjectOf, useGoals } from '../features/goals'
import { useGoalVersion } from '../features/GoalVersions'
import { Improve, useLifts } from '../features/Improve'
import { NextTargetLine } from '../features/NextTargetLine'
import { useOwnWeights } from '../features/WeightDue'
import { formatDay } from '../lib/dates'
import { formatEstimate } from '../lib/format'
import { usePerson } from '../lib/person'
import { useView } from '../lib/view'

/** What to set or change, and nothing when no dialog is open. */
type Editing = { goal?: Goal; subject?: string; period?: Period } | null

export function GoalsPage() {
  const person = usePerson()
  const goals = useGoals()
  const [version] = useGoalVersion()
  const [editing, setEditing] = useState<Editing>(null)
  const waitFor = [useLifts(), useOwnWeights()]
  const add = (
    <Button look="primary" onClick={() => setEditing({})}>
      <Plus aria-hidden className="size-4" /> Set a goal
    </Button>
  )
  if (person) return <EmptyState title="Goals are private">Friends can't see yours, and you can't see theirs.</EmptyState>
  if (version === 'charts') {
    return (
      <EmptyState title="No page in this version">
        Your goals are on <Link to="/" className="underline">Week</Link>, on the page of each exercise and on{' '}
        <Link to="/body-weight" className="underline">Weight</Link>.
      </EmptyState>
    )
  }
  return (
    <>
      <PageHeader title="Goals" note="What you want to lift or weigh in 3, 6 or 12 months. Only you can see them." actions={add} />
      <QueryView query={goals} waitFor={waitFor}>
        {(all) =>
          all.length === 0 ? (
            <EmptyState title="Where do you want to be in a year?" action={add}>
              Pick a lift or your body weight, a number and 3, 6 or 12 months. Your charts then show how far you are and what an even
              pace would be.
            </EmptyState>
          ) : version === 'plan' ? (
            <YearPlan goals={all} onEdit={setEditing} />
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

function Tips({ goals }: { goals: Goal[] }) {
  const lifts = useLifts().data ?? []
  const weights = useOwnWeights().data
  return <Improve title="What to do for your goals" tips={goalTips(firstOfEach(goals), lifts, weights?.weeklyChangeKg)} />
}

const TILES = 6

/** A tile for each goal, the one that is due first in front. Behind it are its numbers, what to do next time and its chart. */
function Board({ goals, onEdit }: Props) {
  const lifts = useLifts().data ?? []
  const shown = goals.toSorted((a, b) => Number(!!a.reachedOn) - Number(!!b.reachedOn) || a.dueOn.localeCompare(b.dueOn)).slice(0, TILES)
  const targetOf = (goal: Goal) => lifts.find(({ exercise }) => exercise.id === goal.exercise?.id)?.nextTarget
  return (
    <WithRail rail={<Tips goals={goals} />}>
      <Cockpit
        label="Your goals"
        tiles={shown.map((goal) => ({
          key: goal.id,
          label: goalName(goal),
          value: formatGoal(goal),
          context: describeGoal(goal).left,
          shape: <GoalRing goal={goal} />,
          content: (
            <>
              <Card
                title={`${goalName(goal)}: ${formatGoal(goal)} in ${goal.months} months`}
                help={
                  goal.exercise
                    ? `Started at and now are what the best of four sessions is worth for ${goal.reps} reps, whatever reps you did.`
                    : 'Measured on the trend, as a single day swings with food and water.'
                }
                actions={
                  <Button className="px-3 py-1" onClick={() => onEdit({ goal })}>
                    Change
                  </Button>
                }
              >
                <StatRow>
                  <Stat label="Started at" value={formatAt(goal, goal.startKg) ?? '–'} context={formatDay(goal.startsOn)} />
                  <Stat label="Now" value={formatAt(goal, goal.currentKg) ?? '–'} context={describeGoal(goal).pace} />
                  <Stat label="Goal" value={formatGoal(goal)} context={goal.exercise && `an estimated 1RM of ${formatEstimate(goal.targetKg)}`} />
                  <Stat label="By" value={formatDay(goal.dueOn)} context={describeGoal(goal).left} />
                </StatRow>
              </Card>
              {targetOf(goal) && !goal.reachedOn && <NextTargetLine target={targetOf(goal)!} />}
              <GoalChart goal={goal} />
            </>
          ),
        }))}
      />
    </WithRail>
  )
}

/** A row for each lift and a column for each period, so the steps on the way to a year from now are next to each other. */
function YearPlan({ goals, onEdit }: Props) {
  const [view, pick] = useView()
  const rows = [...Map.groupBy(goals, subjectOf)].toSorted(([a], [b]) => Number(a === BODY_WEIGHT) - Number(b === BODY_WEIGHT))
  const [picked, ofPicked] = rows.find(([subject]) => subject === view) ?? rows[0]!
  const columns = 'grid grid-cols-3 gap-2 md:grid-cols-[minmax(0,13rem)_repeat(3,minmax(0,1fr))]'
  return (
    <WithRail rail={<Tips goals={goals} />}>
      <Card>
        <div className={`${columns} text-sm text-muted max-md:hidden`}>
          <span className="px-3">Now</span>
          {periods.map(({ value, label }) => (
            <span key={value} className="px-3">
              {label}
            </span>
          ))}
        </div>
        <ul aria-label="Goals for the year" className="flex flex-col gap-2 max-md:gap-5">
          {rows.map(([subject, own]) => (
            <li key={subject} className={columns}>
              <button
                type="button"
                aria-pressed={subject === picked}
                onClick={() => pick(subject)}
                className="flex min-w-0 flex-col justify-center rounded-lg px-3 py-2 text-left hover:bg-well aria-pressed:picked max-md:col-span-3"
              >
                <span className="font-medium">{goalName(own[0]!)}</span>
                <span className="text-sm text-muted">
                  {own[0]!.exercise && 'about '}
                  {formatAt(own[0]!, own[0]!.currentKg) ?? 'nothing to go by yet'}
                </span>
              </button>
              {periods.map(({ value, label }) => {
                const goal = own.find(({ months }) => String(months) === value)
                return goal ? (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${goalName(goal)} in ${label}: ${formatGoal(goal)}`}
                    onClick={() => onEdit({ goal })}
                    className="flex min-w-0 flex-col gap-2 rounded-lg bg-well px-2 py-2 text-left ring-line hover:ring-1 md:px-3"
                  >
                    <span className="text-xs text-muted md:hidden">{label}</span>
                    <strong className="font-semibold tabular-nums max-md:text-xs">{formatGoal(goal)}</strong>
                    <GoalBar goal={goal} />
                    <GoalState goal={goal} tight />
                  </button>
                ) : (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Set a goal for ${goalName(own[0]!)} in ${label}`}
                    onClick={() => onEdit({ subject, period: value })}
                    className="flex min-h-20 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-muted hover:border-muted hover:text-ink"
                  >
                    <Plus aria-hidden className="size-4" />
                    <span className="md:hidden">{label}</span>
                  </button>
                )
              })}
            </li>
          ))}
        </ul>
        <GoalBarLegend />
      </Card>
      <GoalChart key={picked} goal={ofPicked[0]!} />
    </WithRail>
  )
}
