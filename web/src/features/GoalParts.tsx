import { Trophy } from 'lucide-react'
import type { Goal, LiftStatus } from '../api/generated'
import { formatShortDay } from '../lib/dates'
import { formatTarget, formatWeightChange } from '../lib/format'
import { describeGoal, doneShare, formatAt, formatGoal, isBehind, isReady, timeShare } from './goals'
import type { Tip } from './Improve'
import { LiftLink } from './LiftLink'

/** How much is done, with a tick where an even pace would be today. */
export function GoalBar({ goal }: { goal: Goal }) {
  const [done, time] = [doneShare(goal), timeShare(goal)]
  return (
    <span aria-hidden className="relative block h-2 w-full rounded-full bg-level/40">
      <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${done * 100}%` }} />
      {!goal.reachedOn && time > 0 && (
        <span
          className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-goal outline-2 outline-card"
          style={{ left: `${time * 100}%` }}
        />
      )}
    </span>
  )
}

export const GoalBarLegend = () => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
    <li className="inline-flex items-center gap-2">
      <span aria-hidden className="inline-block h-2 w-4 rounded-full bg-accent" /> Done so far
    </li>
    <li className="inline-flex items-center gap-2">
      <span aria-hidden className="inline-block h-3.5 w-0.5 rounded-full bg-goal" /> Where you would be at an even pace
    </li>
  </ul>
)

const RADIUS = 13
const AROUND = 2 * Math.PI * RADIUS

/** The same for a tile, starting at the top. */
export function GoalRing({ goal }: { goal: Goal }) {
  const angle = timeShare(goal) * 2 * Math.PI
  const at = (radius: number) => ({ x: 18 + radius * Math.sin(angle), y: 18 - radius * Math.cos(angle) })
  const [from, to] = [at(RADIUS - 4), at(RADIUS + 4)]
  return (
    <svg aria-hidden viewBox="0 0 36 36" className="size-9 shrink-0">
      <circle cx={18} cy={18} r={RADIUS} fill="none" stroke="var(--level)" strokeOpacity={0.4} strokeWidth={5} />
      <circle
        cx={18}
        cy={18}
        r={RADIUS}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={5}
        strokeDasharray={`${doneShare(goal) * AROUND} ${AROUND}`}
        transform="rotate(-90 18 18)"
      />
      {!goal.reachedOn && <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--ink)" strokeWidth={2} />}
    </svg>
  )
}

/** The words that go with a bar. @param tight leaves out what is to go on a phone, for next to other goals */
export function GoalState({ goal, tight = false }: { goal: Goal; tight?: boolean }) {
  const { left, pace } = describeGoal(goal)
  return (
    <span className={`flex flex-wrap items-center gap-x-1.5 text-muted ${tight ? 'text-xs md:text-sm' : 'text-sm'}`}>
      {goal.reachedOn && <Trophy aria-hidden className="size-4 text-gold" />}
      <span className={tight && pace ? 'max-md:hidden' : ''}>{left}</span>
      {pace && <span className={isBehind(goal) ? 'font-medium text-ink' : ''}>{pace}</span>}
    </span>
  )
}

export const goalName = (goal: Goal) => goal.exercise?.name ?? 'Body weight'

/** What to do about the goals that need it. A lift gets its next target, so this never says something else than the rest of the app. */
export function goalTips(goals: Goal[], lifts: LiftStatus[], weeklyChangeKg?: number | null): Tip[] {
  return goals.flatMap((goal): Tip[] => {
    const lift = lifts.find(({ exercise }) => exercise.id === goal.exercise?.id)
    const by = `${formatGoal(goal)} by ${formatShortDay(goal.dueOn)}`
    if (!isBehind(goal) && !isReady(goal)) return []
    const { pace } = describeGoal(goal)
    if (goal.exercise) {
      if (!lift?.nextTarget) return []
      const why = isReady(goal)
        ? `Next time. Your last sessions are worth ${formatAt(goal, goal.currentKg)}, so ${by} is within reach. It counts once you have done it.`
        : `Next time. You are ${pace} for ${by}.`
      return [{ key: goal.id, title: <LiftLink exercise={goal.exercise} />, todo: formatTarget(lift.nextTarget), why }]
    }
    const weeks = Math.max(1, (new Date(goal.dueOn).getTime() - Date.now()) / (7 * 24 * 60 * 60_000))
    const needed = formatWeightChange((goal.targetKg - goal.currentKg!) / weeks)
    const now = weeklyChangeKg == null ? '' : ` It has been ${formatWeightChange(weeklyChangeKg)} a week lately.`
    return [{ key: goal.id, title: 'Body weight', todo: `${needed} a week`, why: `That gets you to ${by}.${now}` }]
  })
}

/** One tip for each lift or body weight, about the goal that is due first. */
export const firstOfEach = (goals: Goal[]) => [
  ...new Map(goals.filter((goal) => !goal.reachedOn).toReversed().map((goal) => [goal.exercise?.id, goal])).values(),
].toReversed()
