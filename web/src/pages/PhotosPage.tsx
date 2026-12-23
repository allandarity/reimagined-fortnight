import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Camera, ChevronLeft, ChevronRight, Pause, Play, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorText } from '../api/errors'
import type { PhotoDiary, Pose, ProgressPhoto } from '../api/generated'
import {
  deletePhotoMutation,
  getPhotoQueryKey,
  getPhotosOptions,
} from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Dialog } from '../components/ui/Dialog'
import { Select } from '../components/ui/Field'
import { EmptyState, ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { AddPhotos } from '../features/AddPhotos'
import { PhotoFacts, PhotoTips, SetsBetween } from '../features/PhotoFacts'
import { PhotoImage, photoOptions, poseName, poses } from '../features/PhotoImage'
import { describeDue, usePhotosDue } from '../features/PhotosDue'
import { formatDay, formatShortDay, formatWeekday, parseDay } from '../lib/dates'
import { formatEstimate } from '../lib/format'
import { usePerson } from '../lib/person'

const views = [
  { value: 'pair', label: 'Side by side' },
  { value: 'one', label: 'One at a time' },
] as const
export type PhotoView = (typeof views)[number]['value']
export const isPhotoView = (value: unknown): value is PhotoView => views.some((view) => view.value === value)
export const isPose = (value: unknown): value is Pose => poses.some((pose) => pose.value === value)

export interface PhotoFilters {
  pose?: Pose
  view?: PhotoView
  /** The day of the photo on the left. */
  from?: string
  /** The day of the photo on the right, or of the only one. */
  to?: string
  /** Whether to add photos right away, for links that ask for it. */
  add?: boolean
}

interface Props {
  filters: PhotoFilters
  onFilters: (filters: PhotoFilters) => void
}

export function PhotosPage(props: Props) {
  const person = usePerson()
  if (person) {
    return (
      <>
        <PageHeader title="Photos" />
        <EmptyState
          title="Photos are private"
          action={
            <Link to="/photos" search={{ person: undefined }} className={buttonLook()}>
              See your own
            </Link>
          }
        >
          Friends see each other's training and weight, but never each other's photos.
        </EmptyState>
      </>
    )
  }
  return <OwnPhotos {...props} />
}

function OwnPhotos({ filters, onFilters }: Props) {
  const diary = useQuery(getPhotosOptions())
  const add = (adding: boolean) => onFilters({ ...filters, add: adding || undefined })
  const button = (
    <Button look="primary" onClick={() => add(true)}>
      <Camera aria-hidden className="size-4" />
      Add photos
    </Button>
  )
  return (
    <>
      <PageHeader title="Photos" note={diary.data && <WhenDue diary={diary.data} />} actions={button} />
      <QueryView query={diary}>
        {({ photos }) => (
          <>
            {filters.add && (
              <AddPhotos
                photos={photos}
                onClose={() => add(false)}
                onSaved={(date, pose) => onFilters({ view: filters.view, from: filters.from, pose, to: date })}
              />
            )}
            {photos.length === 0 ? (
              <EmptyState title="See what the numbers can't show" action={button}>
                Take a photo from the front, the side or the back once a week. From the second one on you can put them next to
                each other, together with what you weighed and trained. Only you can see them.
              </EmptyState>
            ) : (
              <Photos photos={photos} filters={filters} onFilters={onFilters} />
            )}
          </>
        )}
      </QueryView>
    </>
  )
}

function WhenDue({ diary: { photos, dueOn } }: { diary: PhotoDiary }) {
  const due = usePhotosDue()
  if (!dueOn || photos.length === 0) return 'Only you can see them.'
  if (due) return `Time for new ones. ${describeDue(due)}`
  return `The next ones are due on ${formatWeekday(dueOn)}. Only you can see them.`
}

/** The photo closest to a day, so switching from front to back stays at about the same moment. */
function closest(photos: ProgressPhoto[], day: string) {
  const distance = ({ date }: ProgressPhoto) => Math.abs(parseDay(date).getTime() - parseDay(day).getTime())
  return photos.reduce((best, photo, index) => (distance(photo) < distance(photos[best]!) ? index : best), 0)
}

function Photos({ photos: all, filters, onFilters }: { photos: ProgressPhoto[] } & Props) {
  const taken = poses.filter(({ value }) => all.some((photo) => photo.pose === value))
  const pose = taken.find(({ value }) => value === filters.pose)?.value ?? taken[0]!.value
  const photos = all.filter((photo) => photo.pose === pose)
  const view = photos.length > 1 ? (filters.view ?? 'pair') : 'one'
  const right = filters.to ? closest(photos, filters.to) : photos.length - 1
  // What someone came for is the whole way, so start with the first one
  const left = filters.from ? closest(photos, filters.from) : 0
  const show = (change: PhotoFilters) => onFilters({ ...filters, pose, ...change })
  const [before, after] = [photos[left]!, photos[right]!]
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {taken.length > 1 && (
          <Choice label="Pose" options={taken} value={pose} onChange={(value) => show({ pose: value })} />
        )}
        {photos.length > 1 && (
          <Choice label="Show" options={views} value={view} onChange={(value) => show({ view: value })} />
        )}
      </div>
      {/* The rail comes last on a phone, unlike on other pages: the photos are what someone came for */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <div className={view === 'pair' ? 'grid grid-cols-2 gap-3 sm:gap-5' : 'mx-auto w-full max-w-lg'}>
              {view === 'pair' && (
                <Shot label="Photo on the left" photos={photos} index={left} onPick={(date) => show({ from: date })} />
              )}
              <Shot
                label={view === 'pair' ? 'Photo on the right' : 'Photo'}
                photos={photos}
                index={right}
                onPick={(date) => show({ to: date })}
              />
            </div>
            {photos.length > 1 && (
              <Row
                key={`${pose} ${view}`}
                photos={photos}
                right={right}
                left={view === 'pair' ? left : undefined}
                onPick={(date) => show({ to: date })}
              />
            )}
            {photos.length === 1 && (
              <p className="text-sm text-muted">This is the first one from this side. Next week there is something to compare it with.</p>
            )}
          </Card>
        </div>
        <aside className="flex min-w-0 flex-col gap-4">
          <PhotoTips pose={pose} />
          <PhotoFacts photos={view === 'pair' ? [before, after] : [after]} />
          {view === 'pair' && <SetsBetween pose={pose} from={before.date} to={after.date} />}
        </aside>
      </div>
    </>
  )
}

interface ShotProps {
  label: string
  photos: ProgressPhoto[]
  index: number
  onPick: (date: string) => void
}

/** One photo with its day and weight, and the way to the ones before and after it. */
function Shot({ label, photos, index, onPick }: ShotProps) {
  const [removing, setRemoving] = useState(false)
  const photo = photos[index]!
  const step = (to: ProgressPhoto | undefined, name: string, Icon: typeof ChevronLeft) => (
    <Button aria-label={name} disabled={!to} onClick={() => to && onPick(to.date)} className="h-10 px-2 max-sm:flex-1">
      <Icon aria-hidden className="size-4" />
    </Button>
  )
  return (
    <figure aria-label={label} className="flex min-w-0 flex-col gap-2.5">
      <PhotoImage date={photo.date} pose={photo.pose} className="aspect-[3/4] w-full rounded-lg bg-well object-contain" />
      <figcaption className="flex flex-col gap-2.5">
        {photos.length > 1 && (
          <span className="flex gap-1.5 max-sm:flex-wrap">
            {step(photos[index - 1], 'Photo before', ChevronLeft)}
            <Select
              aria-label="Day of this photo"
              value={photo.date}
              onChange={(event) => onPick(event.target.value)}
              className="min-w-0 flex-1 font-semibold max-sm:-order-1 max-sm:basis-full"
            >
              {photos.map(({ date }) => (
                <option key={date} value={date}>
                  {formatDay(date)}
                </option>
              ))}
            </Select>
            {step(photos[index + 1], 'Photo after', ChevronRight)}
          </span>
        )}
        <span className="flex items-start justify-between gap-2 text-sm">
          <Weight photo={photo} />
          <button
            type="button"
            aria-label={`Remove the photo of ${formatDay(photo.date)}`}
            onClick={() => setRemoving(true)}
            className="rounded p-1 text-muted hover:text-ink"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </span>
      </figcaption>
      {removing && <RemovePhoto photo={photo} onClose={() => setRemoving(false)} />}
    </figure>
  )
}

function Weight({ photo: { date, weightKg, weekWeightKg } }: { photo: ProgressPhoto }) {
  if (weekWeightKg == null) {
    return (
      <span className="text-muted">
        No weigh-in that week.{' '}
        <Link to="/body-weight" className="underline">
          Add one
        </Link>
      </span>
    )
  }
  return (
    <span>
      <strong className="text-lg font-semibold">{formatEstimate(weightKg ?? weekWeightKg)}</strong>{' '}
      <span className="text-muted">
        {weightKg == null ? `on average in the week of ${formatShortDay(date)}` : 'that day'}
      </span>
    </span>
  )
}

const STEP_MS = 800

/** All photos in a row, to walk through them week by week or let them play. */
function Row({ photos, left, right, onPick }: { photos: ProgressPhoto[]; left?: number; right: number; onPick: (date: string) => void }) {
  const queryClient = useQueryClient()
  const [playing, setPlaying] = useState(false)
  const next = photos[right + 1]
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => (next ? onPick(next.date) : setPlaying(false)), STEP_MS)
    return () => clearTimeout(timer)
  })
  const play = async () => {
    // From the photo it is held against, or from the start, and again when it already reached the end
    const start = left ?? 0
    const from = next && right > start ? right : start
    // Fetched first, as a photo that comes in late is one you don't see
    await Promise.all(photos.slice(from).map(({ date, pose }) => queryClient.prefetchQuery(photoOptions(date, pose, 'FULL'))))
    onPick(photos[from]!.date)
    setPlaying(true)
  }
  const pick = (index: number) => {
    setPlaying(false)
    const photo = photos[index]
    if (photo) onPick(photo.date)
  }
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button onClick={() => (playing ? setPlaying(false) : play())}>
          {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
          {playing ? 'Pause' : 'Play week by week'}
        </Button>
        <p className="text-sm text-muted">
          {left == null ? `${right + 1} of ${photos.length}` : 'Play and this row change the photo on the right.'}
        </p>
      </div>
      <ol
        aria-label="All photos of this pose"
        className="relative -mx-1.5 flex gap-1 overflow-x-auto p-0.5"
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') pick(right - 1)
          if (event.key === 'ArrowRight') pick(right + 1)
        }}
      >
        {photos.map(({ date, pose, weekWeightKg }, index) => (
          <li key={date} ref={index === right ? intoRow : undefined}>
            <button
              type="button"
              aria-current={index === right}
              onClick={() => pick(index)}
              className="flex w-20 flex-col gap-1 rounded-lg p-1.5 text-left text-xs hover:bg-well aria-[current=true]:picked aria-[current=true]:font-semibold"
            >
              <PhotoImage
                date={date}
                pose={pose}
                size="SMALL"
                className={`aspect-[3/4] w-full rounded bg-well object-cover ${index === left && left !== right ? 'outline-2 outline-dashed outline-muted' : ''}`}
              />
              <span>{formatShortDay(date)}</span>
              <span className="font-normal text-muted tabular-nums">{weekWeightKg == null ? '–' : formatEstimate(weekWeightKg)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Keeps the photo on screen in view, without moving the page. */
function intoRow(item: HTMLElement | null) {
  const row = item?.closest('ol')
  if (item && row) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2
}

function RemovePhoto({ photo: { date, pose }, onClose }: { photo: ProgressPhoto; onClose: () => void }) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    ...deletePhotoMutation(),
    onSuccess: async () => {
      onClose()
      await queryClient.invalidateQueries({ queryKey: getPhotosOptions().queryKey })
      queryClient.removeQueries({ queryKey: getPhotoQueryKey({ path: { date, pose } }) })
    },
  })
  return (
    <Dialog title="Remove this photo?" onClose={onClose}>
      <p className="text-sm text-muted">
        {poseName(pose)}, {formatWeekday(date)}. It is not kept anywhere else.
      </p>
      {remove.isError && <ErrorNotice>{errorText(remove.error)}</ErrorNotice>}
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Keep it</Button>
        <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate({ path: { date, pose } })}>
          Remove photo
        </Button>
      </div>
    </Dialog>
  )
}
