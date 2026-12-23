import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { getNextWeekOptions, listRoutinesOptions } from '../api/generated/@tanstack/react-query.gen'
import { buttonLook } from '../components/ui/Button'
import { Browse } from '../components/ui/Cockpit'
import { EmptyState } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { NextWeek } from '../features/NextWeek'
import { inTurn, NEXT_WEEK, RoutineList, RoutinePanel } from '../features/Routines'
import { usePerson } from '../lib/person'
import { useView } from '../lib/view'

export function RoutinesPage() {
  const person = usePerson()
  const routines = useQuery(listRoutinesOptions({ query: { person } }))
  const plan = useQuery(getNextWeekOptions({ query: { person } })).data
  const [view, pick] = useView()
  const create = !person && (
    <Link to="/routines/new" className={buttonLook()}>
      <Plus aria-hidden className="size-4" />
      New routine
    </Link>
  )
  return (
    <>
      <PageHeader
        title="Routines"
        note="Learned from the names of your workouts. Workouts without a name of their own are matched by their exercises."
        actions={create}
      />
      <QueryView query={routines}>
        {({ routines: all, nextId }) => {
          const current = inTurn(all.filter((routine) => routine.current), nextId)
          const earlier = all.filter((routine) => !routine.current)
          if (all.length === 0) {
            return (
              <EmptyState title="No routines yet" action={create}>
                Give a workout the same name three times and it shows up here by itself, or set one up yourself.
              </EmptyState>
            )
          }
          const known = view === NEXT_WEEK ? !!plan?.workouts.length : all.some(({ id }) => id === view)
          const picked = known ? view! : (current[0] ?? all[0]!).id
          return (
            <Browse
              label="Routines"
              list={
                <RoutineList current={current} earlier={earlier} nextId={nextId} plan={plan} picked={picked} onPick={pick} />
              }
            >
              {picked === NEXT_WEEK && plan ? (
                <NextWeek plan={plan} />
              ) : (
                <RoutinePanel key={picked} routine={all.find(({ id }) => id === picked)!} nextId={nextId} plan={plan} />
              )}
            </Browse>
          )
        }}
      </QueryView>
    </>
  )
}
