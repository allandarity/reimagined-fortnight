import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorText } from '../api/errors'
import type { PhotoDiary, Weekday } from '../api/generated'
import { getPhotosOptions, setPhotoDayMutation } from '../api/generated/@tanstack/react-query.gen'
import { Select } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { formatWeekday, toDay, weekdays } from '../lib/dates'
import { skipUntil } from '../lib/skip'

/** Kept with the account, so the reminder comes on the same day on a phone and a laptop. */
export function PhotoDay() {
  const queryClient = useQueryClient()
  const diary = useQuery(getPhotosOptions()).data
  const save = useMutation({
    ...setPhotoDayMutation(),
    onSuccess: () => {
      // It was put off until the old day
      skipUntil('photos')
      return queryClient.invalidateQueries({ queryKey: getPhotosOptions().queryKey })
    },
  })
  if (!diary) return null
  const day = save.isPending ? save.variables.body.day : diary.photoDay
  return (
    <div className="flex flex-col gap-1.5 px-3 py-2">
      <label className="flex items-center justify-between gap-4">
        Photo day
        <Select
          value={day ?? ''}
          onChange={(event) => save.mutate({ body: { day: (event.target.value || undefined) as Weekday | undefined } })}
          className="px-2"
        >
          <option value="">Any day</option>
          {weekdays.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <p className="text-xs text-muted">{describe(diary)}</p>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </div>
  )
}

function describe({ dueOn }: PhotoDiary) {
  if (!dueOn) return 'Reminders start after your first photos.'
  return dueOn <= toDay(new Date()) ? 'Time for new ones.' : `Next ones: ${formatWeekday(dueOn)}`
}
