import { useQuery } from '@tanstack/react-query'
import type { PhotoSize, Pose } from '../api/generated'
import { getPhotoOptions } from '../api/generated/@tanstack/react-query.gen'
import { formatDay } from '../lib/dates'

export const poses = [
  { value: 'FRONT', label: 'Front' },
  { value: 'SIDE', label: 'Side' },
  { value: 'BACK', label: 'Back' },
] as const satisfies { value: Pose; label: string }[]
export const poseName = (pose: Pose) => poses.find((each) => each.value === pose)!.label

/** An image that was fetched once is kept, as it only changes when someone replaces it here. */
export const photoOptions = (date: string, pose: Pose, size: PhotoSize) => ({
  ...getPhotoOptions({ path: { date, pose }, query: { size } }),
  staleTime: Infinity,
  gcTime: Infinity,
})

const addresses = new WeakMap<Blob, string>()

/** Never given back, as the photo stays in memory for as long as the app is open anyway. */
function addressOf(image: Blob) {
  const address = addresses.get(image) ?? URL.createObjectURL(image)
  addresses.set(image, address)
  return address
}

interface Props {
  date: string
  pose: Pose
  size?: PhotoSize
  className?: string
}

/** An address alone doesn't show a photo: the api wants to know who asks, which an <img> can't tell it. */
export function PhotoImage({ date, pose, size = 'FULL', className = '' }: Props) {
  const image = useQuery(photoOptions(date, pose, size))
  // The thumbnail is already here most of the time, so going through photos never shows a gap
  const small = useQuery({ ...photoOptions(date, pose, 'SMALL'), enabled: size === 'FULL' })
  const shown = image.data ?? small.data
  const label = `${poseName(pose)}, ${formatDay(date)}`
  if (image.isError) return <span className={`grid place-items-center p-2 text-center text-sm text-muted ${className}`}>Can't load this photo</span>
  if (!shown) return <span role="img" aria-label={`Loading ${label}`} className={`animate-pulse bg-well ${className}`} />
  return <img src={addressOf(shown)} alt={label} className={className} />
}
