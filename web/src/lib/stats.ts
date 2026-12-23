export function median(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

export const mean = (values: number[]) => (values.length === 0 ? 0 : sum(values) / values.length)

/** How much more or less, in percent. Null when there was nothing. */
export const changePercent = (now: number, before?: number | null) => (before ? (now / before - 1) * 100 : null)

/** The same estimate as the api makes: Epley, and only for sets of 12 reps or fewer. */
export function estimateOneRepMax({ weightKg, reps }: { weightKg?: number | null; reps?: number | null }) {
  if (!weightKg || !reps || reps > 12) return null
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30)
}
