import { type ReactNode, useId } from 'react'
import { ReferenceLine } from 'recharts'
import { axisStyle, type LegendItem, type TooltipRow } from './parts'

/** Something to reach on a chart over time. */
export interface ChartGoal {
  /** The first day, and the day it is due or was reached, in milliseconds. */
  from: number
  due: number
  target: number
  label: string
  /** Where it started, for the one goal that gets a line of an even pace. */
  start?: number | null
  /** To get below it instead of above, as for losing weight. */
  below?: boolean
  reached?: boolean
}

const color = 'var(--goal)'

export const goalLegend = (goals: ChartGoal[]): LegendItem[] => [
  ...(goals.length > 0 ? [{ label: 'Goal', color, mark: 'line' as const }] : []),
  ...(goals.some(({ start }) => start != null) ? [{ label: 'Even pace', color, mark: 'dashes' as const }] : []),
]

/**
 * Like a staircase: a goal starts on its first day, or when the one before it is due or reached. One that is still to start is left out,
 * as making room for it leaves little for what was.
 */
const steps = (goals: ChartGoal[]) =>
  goals
    .map((goal) => ({ ...goal, from: Math.max(goal.from, ...goals.filter(({ due }) => due < goal.due).map(({ due }) => due)) }))
    .filter(({ from }) => from <= Date.now())

const paceAt = ({ from, due, start, target }: ChartGoal, x: number) => start! + ((target - start!) * (x - from)) / (due - from)

/** What goals ask for at a moment, for a tooltip. Nothing before their first day. */
export function goalRows(goals: ChartGoal[], x: number, format: (value: number) => string): TooltipRow[] {
  const during = ({ from, due }: ChartGoal) => from <= x && x <= due
  const goal = steps(goals).find(during)
  const paced = goals.find((each) => each.start != null && during(each))
  return [
    ...(goal ? [{ label: 'goal', value: format(goal.target), color }] : []),
    ...(paced ? [{ label: 'even pace', value: format(paceAt(paced, x)), color }] : []),
  ]
}

const DAY = 24 * 60 * 60_000
/** Next to what was. So about two thirds of a chart is for that, and a goal for three months about fits next to the last six. */
const ROOM_AHEAD = 0.55

/** Where the axis ends: when the goal is due, unless that would squeeze what was. */
export const endWithGoals = (goals: ChartGoal[], first: number, last: number) =>
  Math.min(Math.max(last, ...steps(goals).map(({ due }) => due)), last + Math.max((last - first) * ROOM_AHEAD, 14 * DAY))

const BAND = 28
/** Room for the band of the highest goal, and of the lowest one when it is about getting below it. */
export const goalMargin = (goals: ChartGoal[]) => (goals.length > 0 ? BAND + 4 : 8)
export const goalPadding = (goals: ChartGoal[]) => (goals.some(({ below }) => below) ? BAND + 4 : 8)

/** With an edge in the colour of the card, so it stays readable on top of a line. */
const text = { ...axisStyle, fill: 'var(--ink)', fontWeight: 600, stroke: 'var(--card)', strokeWidth: 4, paintOrder: 'stroke' } as const

/** Where recharts puts a line, in pixels. */
interface Ends {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** Where the numbers of the axis end. */
const LEFT = 44
const LETTER = 6

interface Props {
  goals: ChartGoal[]
  /** Where the axis starts and ends, as marks outside of it would not show at all. */
  first: number
  end: number
}

/** Goals from their first day to the day they are due, with the side to get to filled in. Goes inside of a chart. */
export function GoalMarks({ goals, first, end }: Props): ReactNode {
  const id = useId()
  const today = Date.now()
  const paced = goals.find(({ start }) => start != null)
  const down = goals.some(({ below }) => below)
  const line = (from: number, to: number, y: (x: number) => number) => {
    const [left, right] = [Math.max(from, first), Math.min(to, end)]
    return { segment: [{ x: left, y: y(left) }, { x: right, y: y(right) }] as const, ifOverflow: 'extendDomain' as const }
  }
  const inView = ({ from, due }: ChartGoal) => from < end && due > first
  if (goals.length === 0) return null
  return (
    <>
      <defs>
        {[false, true].map((below) => (
          <linearGradient key={String(below)} id={`${id}${below}`} x1="0" x2="0" y1={below ? 0 : 1} y2={below ? 1 : 0}>
            <stop offset="0" stopColor={color} stopOpacity={0.4} />
            <stop offset="1" stopColor={color} stopOpacity={0} />
          </linearGradient>
        ))}
      </defs>
      {first < today && today < end && (
        <ReferenceLine
          x={today}
          stroke="var(--muted)"
          // On the side where no goal is
          label={({ viewBox: { x = 0, y = 0, height = 0 } = {} }: { viewBox?: { x?: number; y?: number; height?: number } }) => (
            <text x={x + 6} y={down ? y + 10 : y + height - 6} {...text} fill="var(--muted)">
              Today
            </text>
          )}
        />
      )}
      {paced && inView(paced) && (
        <ReferenceLine {...line(paced.from, paced.due, (x) => paceAt(paced, x))} stroke={color} strokeWidth={2} strokeDasharray="4 4" />
      )}
      {steps(goals)
        .filter(inView)
        .map(({ from, due, target, label, below = false, reached = false }) => (
          <ReferenceLine
            key={`${due} ${label}`}
            {...line(from, due, () => target)}
            shape={({ x1, x2, y2: y }: Ends) => {
              // Up to where the goal ends, or from the left edge when there is no room before it
              const fits = x2 > LEFT + label.length * LETTER
              // On the other side once it is reached, as the numbers are on this one then
              const under = below !== reached
              return (
                <g>
                  <rect x={x1} width={x2 - x1} y={below ? y : y - BAND} height={BAND} fill={`url(#${id}${below})`} />
                  <line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth={3} strokeLinecap="round" />
                  {due <= end && (
                    <>
                      <circle cx={x2} cy={y} r={6.5} fill="var(--card)" stroke={color} strokeWidth={2.5} />
                      <circle cx={x2} cy={y} r={2.5} fill={color} />
                    </>
                  )}
                  <text
                    x={fits ? x2 + (due <= end ? 7 : 0) : LEFT}
                    y={under ? y + 20 : y - 11}
                    textAnchor={fits ? 'end' : 'start'}
                    {...text}
                  >
                    {label}
                    {due > end && ' →'}
                  </text>
                </g>
              )
            }}
          />
        ))}
    </>
  )
}
