import { formatPercent, formatVolume, formatVolumeChange } from '../lib/format'
import { changePercent } from '../lib/stats'

/**
 * A volume with how much more or less that is than before. Without a colour, because more is not always better: heavier
 * sets with fewer reps are less volume and still progress.
 */
export function VolumeAgainst({ now, before }: { now: number; before?: number | null }) {
  return (
    <>
      {formatVolume(now)}
      <span className="block text-muted">
        <VolumeChange now={now} before={before} />
      </span>
    </>
  )
}

export function VolumeChange({ now, before }: { now: number; before?: number | null }) {
  if (before == null) return null
  const percent = changePercent(now, before)
  if (percent == null) return now > 0 ? 'none before' : null
  if (Math.round(percent) === 0) return 'about the same'
  return (
    <span className="whitespace-nowrap">
      {formatVolumeChange(now - before)} ({formatPercent(Math.round(percent))})
    </span>
  )
}
