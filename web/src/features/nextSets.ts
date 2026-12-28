import type { LoggedSet, NextSet, NextTarget, PlannedExercise, Routine, WeekPlan } from '../api/generated'
import { formatWeight, plural } from '../lib/format'
import { sum } from '../lib/stats'

/** A routine with the sets that next week's plan adds or takes away worked in. */
export function planOf(routine: Routine, plan?: WeekPlan): PlannedExercise[] {
  const suggested = plan?.workouts.find((workout) => workout.routine.id === routine.id)?.exercises
  if (!suggested) return routine.exercises
  return routine.exercises.map((planned) => {
    const next = suggested.find(({ exercise }) => exercise.id === planned.exercise.id)
    return next ? { ...planned, sets: next.sets, nextSets: next.nextSets } : planned
  })
}

export interface Step {
  set: NextSet
  /** The set it builds on. Only for the heaviest ones, as the others stay the same. */
  before?: LoggedSet
  otherWeight: boolean
  /** How many reps more or fewer. At another weight that says nothing, so then it is 0. */
  reps: number
  /** Anything to do differently from last time. */
  isNew: boolean
  /** An extra set after one that takes everything. */
  fewerThanBefore: boolean
}

/** Every set next to what it was last time. */
export function stepsOf({ nextSets, nextTarget }: { nextSets: NextSet[]; nextTarget?: NextTarget }): Step[] {
  let targets = 0
  return nextSets.map((set, index) => {
    const before = set.kind === 'TARGET' ? nextTarget?.lastSets[targets++] : undefined
    const otherWeight = !!before && before.weightKg !== set.weightKg
    const reps = before && !otherWeight ? set.reps - (before.reps ?? set.reps) : 0
    const isExtra = set.kind === 'EXTRA'
    return {
      set,
      before,
      otherWeight,
      reps,
      isNew: isExtra || otherWeight || reps !== 0,
      fewerThanBefore: isExtra && set.reps < (nextSets[index - 1]?.reps ?? 0),
    }
  })
}

/** What it comes to when every set works out. */
export const volumeOf = (lifts: PlannedExercise[]) =>
  sum(lifts.flatMap(({ nextSets }) => nextSets.map(({ weightKg, reps }) => (weightKg ?? 0) * reps)))

export const setsOf = (lifts: PlannedExercise[]) => sum(lifts.map(({ sets }) => sets))

/** What makes a set other than a regular one, if anything. */
export const typeOf = ({ type }: NextSet) => (type === 'DROPSET' ? 'drop set' : type === 'FAILURE' ? 'to failure' : null)

export const formatNextSet = (set: NextSet) =>
  set.weightKg == null ? plural(set.reps, 'rep') : `${formatWeight(set.weightKg)}\u00a0×\u00a0${set.reps}`

/** Sets after each other at the same weight, as people say them: 60 kg for 10 and 9. */
export function groupsOf(steps: Step[]) {
  const groups: Step[][] = []
  for (const step of steps) {
    const last = groups.at(-1)?.at(-1)
    const fits = last && last.set.weightKg === step.set.weightKg && last.set.type === step.set.type
    if (fits) groups.at(-1)!.push(step)
    else groups.push([step])
  }
  return groups
}
