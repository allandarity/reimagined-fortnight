import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { FileUp } from 'lucide-react'
import { type DragEvent, useState } from 'react'
import { errorText } from '../api/errors'
import type { ImportResult } from '../api/generated'
import {
  getWorkoutOptions,
  importWorkoutsMutation,
  listImportsOptions,
} from '../api/generated/@tanstack/react-query.gen'
import { buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Table } from '../components/ui/Table'
import { ExerciseReview } from '../features/ExerciseReview'
import { WorkoutOverview } from '../features/WorkoutOverview'
import { formatMoment, formatWeekday } from '../lib/dates'
import { formatWhole, muscleName } from '../lib/format'

export function UploadPage() {
  const queryClient = useQueryClient()
  const upload = useMutation({
    ...importWorkoutsMutation(),
    onSuccess: () => queryClient.invalidateQueries(),
  })
  return (
    <>
      <PageHeader
        title="Upload workouts"
        note="In Hevy, go to Settings, then Export & Import Data, and export your workouts. Upload the whole file every time: only what is new or changed gets added."
      />
      <DropZone busy={upload.isPending} onFile={(file) => upload.mutate({ body: { file } })} />
      <div aria-live="polite" className="flex flex-col gap-6 empty:hidden">
        {upload.isError && <ErrorNotice>{errorText(upload.error)}</ErrorNotice>}
        {upload.isSuccess && <Result result={upload.data} />}
      </div>
      <EarlierUploads />
    </>
  )
}

function DropZone({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false)
  const drop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    const file = event.dataTransfer.files[0]
    if (file && !busy) onFile(file)
  }
  return (
    <label
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={`flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed bg-card px-6 py-12 text-center transition-colors focus-within:border-accent hover:border-muted ${over ? 'border-accent' : 'border-line'}`}
    >
      <FileUp aria-hidden className="size-8 text-muted" />
      <span className="font-semibold">{busy ? 'Reading your workouts…' : 'Drop workouts.csv here, or choose a file'}</span>
      <input
        type="file"
        accept=".csv,text/csv"
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          // Otherwise choosing the same file again does nothing
          event.target.value = ''
        }}
      />
    </label>
  )
}

const plural = (count: number, word: string) => `${formatWhole(count)} ${word}${count === 1 ? '' : 's'}`

function Result({ result: { summary, rejectedRows, newExercises, latestWorkoutId } }: { result: ImportResult }) {
  const changed = summary.workoutsAdded + summary.workoutsUpdated > 0
  return (
    <>
      <Card
        title={
          changed
            ? `${plural(summary.workoutsAdded, 'workout')} added${summary.workoutsUpdated > 0 ? `, ${formatWhole(summary.workoutsUpdated)} updated` : ''}`
            : 'Nothing new in this file'
        }
        note={summary.workoutsUnchanged > 0 && `${plural(summary.workoutsUnchanged, 'workout')} already up to date.`}
        actions={
          <Link to="/" className={buttonLook('primary')}>
            See your week
          </Link>
        }
      >
        {summary.rowsRejected > 0 && (
          <details className="text-sm" open>
            <summary className="font-medium">{plural(summary.rowsRejected, 'row')} skipped</summary>
            <ul className="mt-2 flex flex-col gap-1 text-muted">
              {rejectedRows.map((row) => (
                <li key={row.line}>
                  Line {row.line}: {row.reason}
                </li>
              ))}
              {summary.rowsRejected > rejectedRows.length && (
                <li>and {plural(summary.rowsRejected - rejectedRows.length, 'more row')}</li>
              )}
            </ul>
          </details>
        )}
        {newExercises.length > 0 && (
          <details className="text-sm">
            <summary className="font-medium">
              {plural(newExercises.length, 'new exercise')}: check that the muscle groups are right
            </summary>
            <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
              {newExercises.map((exercise) => (
                <li key={exercise.id} className="flex justify-between gap-3">
                  <Link to="/exercises/$id" params={{ id: exercise.id }} className="truncate hover:underline">
                    {exercise.name}
                  </Link>
                  <span className="shrink-0 text-muted">{muscleName(exercise.primaryMuscle)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>
      {latestWorkoutId && <LatestWorkout id={latestWorkoutId} />}
    </>
  )
}

function LatestWorkout({ id }: { id: string }) {
  const workout = useQuery(getWorkoutOptions({ path: { id } }))
  return (
    <QueryView query={workout}>
      {(review) => (
        <>
          <h2 className="text-xl font-bold">Your last workout, {formatWeekday(review.summary.startedAt)}</h2>
          <WorkoutOverview review={review} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {review.exercises.map((reviewed) => (
              <ExerciseReview key={reviewed.exercise.id} reviewed={reviewed} />
            ))}
          </div>
        </>
      )}
    </QueryView>
  )
}

function EarlierUploads() {
  const imports = useQuery(listImportsOptions())
  if (!imports.data?.length) return null
  return (
    <Card title="Earlier uploads">
      <Table
        caption="Earlier uploads, newest first"
        rows={imports.data}
        rowKey={(entry) => entry.id}
        columns={[
          { header: 'When', cell: (entry) => formatMoment(entry.importedAt) },
          { header: 'File', cell: (entry) => entry.fileName },
          { header: 'Added', numeric: true, cell: (entry) => entry.workoutsAdded },
          { header: 'Updated', numeric: true, cell: (entry) => entry.workoutsUpdated },
          { header: 'Rows skipped', numeric: true, cell: (entry) => entry.rowsRejected },
        ]}
      />
    </Card>
  )
}
