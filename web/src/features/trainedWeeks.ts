import type { ExerciseSession } from '../api/generated'
import { addDays, weekStart } from '../lib/dates'
import { sum } from '../lib/stats'

/** From the first week to the last. Weeks without the exercise count too, or a gap would look like steady training. */
export function trainedWeeks(sessions: ExerciseSession[]) {
  if (sessions.length === 0) return []
  const byWeek = Map.groupBy(sessions, (session) => weekStart(session.startedAt.slice(0, 10)))
  const starts = [...byWeek.keys()].sort()
  const weeks: { start: string; sets: number; volumeKg: number }[] = []
  for (let start = starts[0]!; start <= starts.at(-1)!; start = addDays(start, 7)) {
    const inWeek = byWeek.get(start) ?? []
    weeks.push({
      start,
      sets: sum(inWeek.map((session) => session.workingSets)),
      volumeKg: sum(inWeek.map((session) => session.volumeKg)),
    })
  }
  return weeks
}
