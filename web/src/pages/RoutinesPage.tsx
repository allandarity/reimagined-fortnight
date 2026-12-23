import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import type { Routine } from '../api/generated'
import { getNextWeekOptions, listRoutinesOptions } from '../api/generated/@tanstack/react-query.gen'
import { buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Section } from '../components/ui/Section'
import { NextWeek } from '../features/NextWeek'
import { RoutineCards } from '../features/RoutineCards'
import { formatDay } from '../lib/dates'
import { usePerson } from '../lib/person'

export function RoutinesPage() {
  const person = usePerson()
  const routines = useQuery(listRoutinesOptions({ query: { person } }))
  const plan = useQuery(getNextWeekOptions({ query: { person } })).data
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
          const current = all.filter((routine) => routine.current)
          const earlier = all.filter((routine) => !routine.current)
          if (all.length === 0) {
            return (
              <EmptyState title="No routines yet" action={create}>
                Give a workout the same name three times and it shows up here by itself, or set one up yourself.
              </EmptyState>
            )
          }
          return (
            <>
              {current.length > 0 && (
                <Section
                  title="Ready for the week"
                  note="Every routine you use, with what to improve worked in. Update them in Hevy in one go: each target builds on the last time you did the exercise, for your heaviest sets."
                >
                  <RoutineCards routines={current} nextId={nextId} plan={plan} />
                </Section>
              )}
              {plan && plan.workouts.length > 0 && <NextWeek plan={plan} />}
              {earlier.length > 0 && (
                <Section title="Earlier" note="Not done in the last six weeks.">
                  <Routines routines={earlier} />
                </Section>
              )}
            </>
          )
        }}
      </QueryView>
    </>
  )
}

const RoutineLink = ({ routine }: { routine: Routine }) => (
  <Link to="/routines/$id" params={{ id: routine.id }} className="hover:underline">
    {routine.name}
  </Link>
)

function describe({ sessions, lastDone, daysBetween, saved }: Routine) {
  if (!lastDone) return 'Not done yet'
  return [
    `${sessions} times, last on ${formatDay(lastDone)}`,
    daysBetween != null && `about every ${daysBetween} days`,
    saved && 'your own plan',
  ]
    .filter(Boolean)
    .join(', ')
}

const Routines = ({ routines }: { routines: Routine[] }) => (
  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
    {routines.map((routine) => (
      <li key={routine.id} className="flex">
        <Card title={<RoutineLink routine={routine} />} note={describe(routine)} className="w-full">
          <p className="text-sm">{routine.exercises.map(({ exercise }) => exercise.name).join(', ')}</p>
        </Card>
      </li>
    ))}
  </ul>
)
