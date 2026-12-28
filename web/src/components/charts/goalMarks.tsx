import type { ReactNode } from 'react'
import { ReferenceDot, ReferenceLine } from 'recharts'
import { formatTime } from '../../lib/dates'
import { axisStyle, type LegendItem } from './parts'

/** Something to reach on a chart over time. */
export interface ChartGoal {
  /** The first day and the last, in milliseconds. */
  from: number
  due: number
  /** Where it started. */
  start: number
  target: number
  label: string
}

/**
 * How goals are drawn. A path goes from the first day to the goal, so you see whether you are above or below it. A level is a line to
 * grow towards. Steps are the levels of each period, one after the other.
 */
export type GoalLook = 'path' | 'level' | 'steps'

const color = 'var(--goal)'
const line = { stroke: color, strokeWidth: 2, ifOverflow: 'extendDomain' } as const

export const goalLegend = (look: GoalLook): LegendItem => ({
  label: { path: 'The way to your goal', level: 'Goal', steps: 'Goal for each period' }[look],
  color,
  mark: 'dashes',
})

interface Point {
  x: number
  y: number
  label?: string
}

/** The corners of what is drawn, the goal that is due first in front. */
function corners(goals: ChartGoal[], look: GoalLook): Point[] {
  const inOrder = goals.toSorted((a, b) => a.due - b.due)
  const first = inOrder.toSorted((a, b) => a.from - b.from)[0]
  if (!first) return []
  if (look === 'path') {
    return [{ x: first.from, y: first.start }, ...inOrder.map(({ due, target, label }) => ({ x: due, y: target, label }))]
  }
  return inOrder.flatMap(({ due, target, label }, index) => [
    { x: inOrder[index - 1]?.due ?? first.from, y: target },
    { x: due, y: target, label },
  ])
}

const between = (a: Point, b: Point, x: number) => (a.x === b.x ? b.y : a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y))

/** What the goal asks for at a moment, or null before and after it. */
export function goalAt(goals: ChartGoal[], look: GoalLook, x: number) {
  if (look === 'level') return goals[0] && x >= goals[0].from ? goals[0].target : null
  const points = corners(goals, look)
  const index = points.findIndex((point, i) => i > 0 && points[i - 1]!.x <= x && x <= point.x)
  return index < 0 ? null : between(points[index - 1]!, points[index]!, x)
}

const DAY = 24 * 60 * 60_000

/** Where the axis ends. What is to come never gets more room than what was, or a year ahead would squeeze it into a corner. */
export function endWithGoals(goals: ChartGoal[], look: GoalLook, first: number, last: number) {
  if (look === 'level' || goals.length === 0) return last
  const due = Math.max(...goals.map((goal) => goal.due))
  return Math.max(last, Math.min(due, last + Math.max(last - first, 60 * DAY)))
}

/** With an edge in the colour of the card, so it stays readable on top of a line. */
const text = { ...axisStyle, fill: 'var(--ink)', fontWeight: 600, stroke: 'var(--card)', strokeWidth: 4, paintOrder: 'stroke' } as const

interface LabelProps {
  viewBox?: { x?: number; y?: number; width?: number }
}

interface MarksProps {
  goals: ChartGoal[]
  look: GoalLook
  /** Where the axis starts and ends, as marks outside of it would not show at all. */
  first: number
  end: number
}

/** Goes inside of a chart. */
export function GoalMarks({ goals, look, first, end }: MarksProps): ReactNode {
  if (look === 'level') {
    return goals.map(({ target, due, label }) => (
      <ReferenceLine
        key={due}
        y={target}
        strokeDasharray="6 4"
        {...line}
        // On the left, as the newest numbers are on the right and get close to it
        label={({ viewBox }: LabelProps) => (
          <text x={(viewBox?.x ?? 0) + 8} y={(viewBox?.y ?? 0) - 8} {...text}>
            {label} by {formatTime(due)}
          </text>
        )}
      />
    ))
  }
  const points = corners(goals, look)
  // Where the way goes on past the edge there is only room for words when no other goal has them
  const alone = !points.some((point) => point.label && point.x >= first && point.x <= end)
  return points.slice(1).map((to, index) => {
    const from = points[index]!
    if (from.x > end || to.x < first) return null
    const left = { x: Math.max(from.x, first), y: from.x < first ? between(from, to, first) : from.y }
    const right = { x: Math.min(to.x, end), y: to.x > end ? between(from, to, end) : to.y }
    const cut = to.x > end
    return [
      <ReferenceLine key={`${index} line`} segment={[left, right]} strokeDasharray="6 4" {...line} />,
      to.label && (!cut || alone) && (
        <ReferenceDot
          key={`${index} goal`}
          {...right}
          // No mark where the way goes on past the edge
          r={cut ? 0 : 5}
          fill="var(--card)"
          stroke={color}
          strokeWidth={2.5}
          ifOverflow="extendDomain"
          // Next to the riser of a step, not across it
          label={({ viewBox: { x = 0, y = 0, width = 0 } = {} }: LabelProps) => (
            <text x={look === 'steps' && !cut ? x - 2 : x + width} y={y - 8} textAnchor="end" {...text}>
              {cut ? `on to ${to.label}` : to.label}
            </text>
          )}
        />
      ),
    ]
  })
}
