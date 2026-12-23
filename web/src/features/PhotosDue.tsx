import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Camera } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { getPhotosOptions } from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { addDays, daysBetween, formatShortDay, toDay } from '../lib/dates'
import { usePerson } from '../lib/person'

const SKIPPED = 'photos-skipped-until'
const DAYS_SKIPPED = 7

function skip() {
  localStorage.setItem(SKIPPED, addDays(toDay(new Date()), DAYS_SKIPPED))
  // Browsers only tell the other tabs
  window.dispatchEvent(new StorageEvent('storage', { key: SKIPPED }))
}

function onSkip(changed: () => void) {
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}

/** The day of the last photos when it is time for new ones. Whoever never took any isn't reminded to start. */
export function usePhotosDue(): string | undefined {
  const person = usePerson()
  const { data } = useQuery({ ...getPhotosOptions(), enabled: !person })
  const skippedUntil = useSyncExternalStore(onSkip, () => localStorage.getItem(SKIPPED) ?? '')
  const today = toDay(new Date())
  if (person || !data?.dueOn || today < data.dueOn || today < skippedUntil) return undefined
  return data.photos.at(-1)?.date
}

export function describeDue(last: string) {
  const days = daysBetween(last, toDay(new Date()))
  return `The last ones are from ${formatShortDay(last)}, ${days} days ago.`
}

/** On the first page, as nobody looks for a reminder. */
export function PhotosDue() {
  const last = usePhotosDue()
  if (!last) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-xl bg-card px-4 py-3 text-sm sm:px-5">
      <span aria-hidden className="next-up shrink-0 rounded-lg p-2">
        <Camera className="size-5" />
      </span>
      <p className="min-w-0 flex-1 basis-52">
        <strong className="font-semibold">Time for new photos.</strong>{' '}
        <span className="text-muted">{describeDue(last)}</span>
      </p>
      <span className="flex gap-2">
        <Button onClick={skip}>Not this week</Button>
        <Link to="/photos" search={{ add: true }} className={buttonLook('primary')}>
          Add photos
        </Link>
      </span>
    </div>
  )
}
