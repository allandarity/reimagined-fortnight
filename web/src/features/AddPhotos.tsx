import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import { type Pose, type ProgressPhoto, recordBodyWeight, savePhoto } from '../api/generated'
import { getBodyWeightsOptions, getPhotoQueryKey } from '../api/generated/@tanstack/react-query.gen'
import { Button } from '../components/ui/Button'
import { Dialog } from '../components/ui/Dialog'
import { Field, Input } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { EARLIEST_DAY, toDay } from '../lib/dates'
import { formatWeight } from '../lib/format'
import { type PhotoFiles, preparePhoto } from '../lib/photos'
import { PhotoImage, poses } from './PhotoImage'
import { useWeightsChanged } from './WeightDue'

interface Props {
  photos: ProgressPhoto[]
  onClose: () => void
  onSaved: (date: string, pose: Pose) => void
}

type Chosen = Partial<Record<Pose, PhotoFiles & { preview: string }>>

/** Up to three photos of one day, and what you weighed. */
export function AddPhotos({ photos, onClose, onSaved }: Props) {
  const queryClient = useQueryClient()
  const weightsChanged = useWeightsChanged()
  const today = toDay(new Date())
  const [date, setDate] = useState(today)
  const [weight, setWeight] = useState('')
  const [chosen, setChosen] = useState<Chosen>({})
  const [unreadable, setUnreadable] = useState(false)
  const weighed = useQuery(getBodyWeightsOptions()).data?.entries.find((entry) => entry.date === date)

  const choose = async (pose: Pose, file: File) => {
    try {
      const files = await preparePhoto(file)
      setChosen((before) => ({ ...before, [pose]: { ...files, preview: URL.createObjectURL(files.small) } }))
      setUnreadable(false)
    } catch {
      setUnreadable(true)
    }
  }
  const save = useMutation({
    mutationFn: async () => {
      if (weight) await recordBodyWeight({ path: { date }, body: { weightKg: Number(weight) }, throwOnError: true })
      for (const { value: pose } of poses) {
        const files = chosen[pose]
        if (!files) continue
        await savePhoto({ path: { date, pose }, body: { full: files.full, small: files.small }, throwOnError: true })
        await queryClient.invalidateQueries({ queryKey: getPhotoQueryKey({ path: { date, pose } }) })
      }
    },
    onSuccess: () => onSaved(date, poses.find(({ value }) => chosen[value])!.value),
    // What was saved before something failed is there as well
    onSettled: weightsChanged,
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate()
  }
  return (
    <Dialog title="Add photos" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-3">
          <Field label="Day">
            <Input
              type="date"
              required
              min={EARLIEST_DAY}
              max={today}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Field label="Weight in kg">
            <Input
              type="number"
              inputMode="decimal"
              min={20}
              max={400}
              step={0.05}
              value={weight}
              placeholder={weighed ? formatWeight(weighed.weightKg) : 'Optional'}
              onChange={(event) => setWeight(event.target.value)}
              className="w-32"
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {poses.map(({ value: pose, label }) => (
            <Slot
              key={pose}
              pose={pose}
              label={label}
              preview={chosen[pose]?.preview}
              before={photos.findLast((photo) => photo.pose === pose && photo.date <= date)?.date}
              replaces={photos.some((photo) => photo.pose === pose && photo.date === date)}
              onFile={(file) => choose(pose, file)}
            />
          ))}
        </div>
        <p className="text-sm text-muted">
          One of them is enough. The same spot, light and time of day as last time makes them easier to compare.
        </p>
        {unreadable && <ErrorNotice>Your browser can't read this photo. Save it as a JPEG and try again.</ErrorNotice>}
        {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={save.isPending || Object.keys(chosen).length === 0}>
            {save.isPending ? 'Saving…' : 'Save photos'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

interface SlotProps {
  pose: Pose
  label: string
  preview?: string
  /** The last photo of this pose, to stand the same way. */
  before?: string
  replaces: boolean
  onFile: (file: File) => void
}

function Slot({ pose, label, preview, before, replaces, onFile }: SlotProps) {
  return (
    <label className="flex cursor-pointer flex-col gap-1.5 text-sm font-medium">
      {label}
      <span className="relative grid aspect-[3/4] place-items-center overflow-hidden rounded-md border-2 border-dashed border-line bg-well focus-within:border-accent hover:border-muted">
        {preview ? (
          <img src={preview} alt={`${label}, chosen`} className="absolute inset-0 size-full object-contain" />
        ) : (
          <>
            {before && <PhotoImage date={before} pose={pose} size="SMALL" className="absolute inset-0 size-full object-contain opacity-30" />}
            <Camera aria-hidden className="relative size-6" />
          </>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file)
            event.target.value = ''
          }}
        />
      </span>
      {replaces && <span className="font-normal text-muted">Replaces the one of this day</span>}
    </label>
  )
}
