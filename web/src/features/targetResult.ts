import type { ReviewedExercise } from '../api/generated'
import { formatSets, formatTarget, formatWeight } from '../lib/format'

/** What was done with the weight of the target or more. When there is nothing, how heavy it did get. */
export function doneForTarget({ targetResult, sets }: ReviewedExercise) {
  const done = sets.filter(({ type, weightKg, reps }) => type !== 'WARMUP' && weightKg && reps)
  const atWeight = done.filter(({ weightKg }) => weightKg! >= (targetResult?.weightKg ?? 0))
  return atWeight.length > 0 ? formatSets(atWeight) : `${formatWeight(Math.max(...done.map(({ weightKg }) => weightKg!)))} at most`
}

/** The target from before a workout next to what became of it. Null without a target. */
export function describeResult(reviewed: ReviewedExercise) {
  const { targetResult: target } = reviewed
  if (!target) return null
  return target.outcome === 'MET'
    ? `You hit your target of ${formatTarget(target)}.`
    : `Your target was ${formatTarget(target)}. You did ${doneForTarget(reviewed)}.`
}
