import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Camera } from 'lucide-react'
import type { Weekday } from '../api/generated'
import { getPhotosOptions } from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { addDays, daysBetween, formatShortDay, nextWeekday, toDay } from '../lib/dates'
import { usePerson } from '../lib/person'
import { skipUntil, useSkipped } from '../lib/skip'
import { Reminder } from './Reminder'

/** The day of the last photos, once it is time for new ones. Whoever never took any isn't reminded to start. */
export function usePhotosDue(): { last: string; photoDay?: Weekday } | undefined {
  const person = usePerson()
  const { data } = useQuery({ ...getPhotosOptions(), enabled: !person })
  const skipped = useSkipped('photos')
  const today = toDay(new Date())
  if (person || !data?.dueOn || today < data.dueOn || skipped) return undefined
  return { last: data.photos.at(-1)!.date, photoDay: data.photoDay }
}

export function describeDue(last: string) {
  const days = daysBetween(last, toDay(new Date()))
  return `The last ones are from ${formatShortDay(last)}, ${days} days ago.`
}

/** On the first page, as nobody looks for a reminder. */
export function PhotosDue() {
  const due = usePhotosDue()
  if (!due) return null
  const today = toDay(new Date())
  const skip = () => skipUntil('photos', due.photoDay ? nextWeekday(today, due.photoDay) : addDays(today, 7))
  return (
    <Reminder icon={Camera} title="Time for new photos." note={describeDue(due.last)}>
      <span className="flex gap-2">
        <Button onClick={skip}>Not this week</Button>
        <Link to="/photos" search={{ add: true }} className={buttonLook('primary')}>
          Add photos
        </Link>
      </span>
    </Reminder>
  )
}
