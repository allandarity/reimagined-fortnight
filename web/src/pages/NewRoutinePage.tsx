import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { createRoutineMutation, getWorkoutOptions } from '../api/generated/@tanstack/react-query.gen'
import { Crumbs } from '../components/ui/Crumbs'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { type PlanLine, RoutineEditor } from '../features/RoutineEditor'

interface Props {
  /** A workout to start from. */
  from?: string
  onDone: (id?: string) => void
}

export function NewRoutinePage({ from, onDone }: Props) {
  return (
    <>
      <Crumbs>
        <Link to="/routines">Routines</Link>
        New
      </Crumbs>
      <PageHeader title="New routine" />
      {from ? <FromWorkout id={from} onDone={onDone} /> : <Editor start={[]} onDone={onDone} />}
    </>
  )
}

function FromWorkout({ id, onDone }: { id: string; onDone: Props['onDone'] }) {
  const workout = useQuery(getWorkoutOptions({ path: { id } }))
  return (
    <QueryView query={workout}>
      {(review) => (
        <Editor
          onDone={onDone}
          start={review.exercises.map(({ exercise, sets }) => ({
            exercise,
            sets: Math.max(1, sets.filter((set) => set.type !== 'WARMUP').length),
          }))}
        />
      )}
    </QueryView>
  )
}

function Editor({ start, onDone }: { start: PlanLine[]; onDone: Props['onDone'] }) {
  const queryClient = useQueryClient()
  const create = useMutation({
    ...createRoutineMutation(),
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries()
      onDone(id)
    },
  })
  return (
    <RoutineEditor
      startName=""
      start={start}
      saving={create.isPending}
      error={create.error}
      onSave={(exercises, name) => create.mutate({ body: { name, exercises } })}
      onCancel={() => onDone()}
    />
  )
}
