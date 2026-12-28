import type { ExerciseSession } from '../api/generated'
import { addDays, weekStart } from '../lib/dates'
import { sum } from '../lib/stats'

const weekOf = (session: ExerciseSession) => weekStart(session.startedAt.slice(0, 10))

/**
 * From the first week of a period to its last. Weeks without the exercise count too, or a gap would look like steady
 * training. Weeks are always whole, or a period that starts on a Friday would start with a dip.
 *
 * @param shown the sessions within the period
 */
export function trainedWeeks(all: ExerciseSession[], shown = all) {
  const [first, from, until] = [all[0], shown[0], shown.at(-1)]
  if (!first || !from || !until) return []
  const byWeek = Map.groupBy(all, weekOf)
  const volumeIn = (week: string) => sum((byWeek.get(week) ?? []).map((session) => session.volumeKg))
  const weeks: { start: string; sets: number; volumeKg: number; beforeKg?: number }[] = []
  for (let start = weekOf(from); start <= weekOf(until); start = addDays(start, 7)) {
    weeks.push({
      start,
      sets: sum((byWeek.get(start) ?? []).map((session) => session.workingSets)),
      volumeKg: volumeIn(start),
      beforeKg: start > weekOf(first) ? volumeIn(addDays(start, -7)) : undefined,
    })
  }
  return weeks
}
