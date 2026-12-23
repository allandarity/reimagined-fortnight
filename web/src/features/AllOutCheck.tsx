import { Link } from '@tanstack/react-router'
import type { ExerciseSession, LoggedSet } from '../api/generated'
import { Key } from '../components/charts/parts'
import { Card } from '../components/ui/Card'
import { formatDay } from '../lib/dates'
import { doubtAbout, formatSet } from '../lib/format'

const SHOWN = 6

const isAllOut = (set: LoggedSet) => set.type !== 'WARMUP' && set.rpe === 10

/** Sets logged at RPE 10, held against what was still possible after them. */
export function AllOutCheck({ sessions, exercise }: { sessions: ExerciseSession[]; exercise: string }) {
  const sets = sessions.flatMap((session) => session.sets.filter(isAllOut).map((set) => ({ session, set })))
  if (sets.length === 0) return null
  const parts = [
    { label: 'had a rep left', count: sets.filter(({ set }) => set.spareReps).length, color: 'var(--accent)' },
    { label: 'real tens', count: sets.filter(({ set }) => set.spareReps === 0).length, color: 'var(--level)' },
    { label: "can't tell", count: sets.filter(({ set }) => set.spareReps == null).length, color: 'var(--line)' },
  ]
  const doubted = sets.filter(({ set }) => doubtAbout(set)).toReversed()
  return (
    <Card
      title="Were your tens really tens?"
      note="When the next set at the same weight has as many reps, the one before had at least one left. The last set has nothing after it to tell."
    >
      <div className="flex flex-col gap-2">
        <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-sm">
          {parts
            .filter((part) => part.count > 0)
            .map((part) => (
              <span key={part.label} style={{ flexGrow: part.count, background: part.color }} />
            ))}
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {parts.map((part) => (
            <li key={part.label} className="inline-flex items-center gap-2 text-muted">
              <Key color={part.color} mark="bar" />
              <span>
                <strong className="font-semibold text-ink tabular-nums">{part.count}</strong> {part.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {doubted.length > 0 && (
        <ul aria-label="Sets with more in them" className="flex flex-col text-sm">
          {doubted.slice(0, SHOWN).map(({ session, set }, index) => (
            <li key={index} className="flex justify-between gap-3 border-t border-line py-1.5">
              <Link
                to="/workouts/$id"
                params={{ id: session.workoutId }}
                search={{ exercise }}
                className="text-muted hover:underline"
              >
                {formatDay(session.startedAt)}
              </Link>
              <span className="flex-1 tabular-nums">{formatSet(set)}</span>
              <span className="text-right">{doubtAbout(set)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
