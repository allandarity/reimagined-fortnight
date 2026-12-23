import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { LiftStatus } from '../api/generated'
import { getNextWeekOptions, listLiftsOptions, listRoutinesOptions } from '../api/generated/@tanstack/react-query.gen'
import { Card } from '../components/ui/Card'
import { QueryView } from '../components/ui/QueryView'
import { formatShortDay } from '../lib/dates'
import { addsWeight } from '../lib/format'
import { usePerson } from '../lib/person'
import { PlanRows } from './PlanRows'
import { setChanges } from './Routines'

/** The routine whose turn it is, or all lifts for whoever has no routines. */
export function NextUp() {
  const person = usePerson()
  const routines = useQuery(listRoutinesOptions({ query: { person } }))
  const plan = useQuery(getNextWeekOptions({ query: { person } })).data
  return (
    <QueryView query={routines}>
      {({ nextId, routines: all }) => {
        const next = all.find((routine) => routine.id === nextId)
        if (!next) return <NextLifts />
        const ready = next.exercises.filter(({ nextTarget }) => nextTarget && addsWeight(nextTarget.reason)).length
        return (
          <Card
            title={
              <>
                Next up:{' '}
                <Link to="/routines/$id" params={{ id: next.id }} className="hover:underline">
                  {next.name}
                </Link>
              </>
            }
            note={[
              next.lastDone && `Last done ${formatShortDay(next.lastDone)}, the longest ago of your routines.`,
              ready > 0 && `${ready} of ${next.exercises.length} exercises ${ready === 1 ? 'is' : 'are'} ready for more weight.`,
            ]
              .filter(Boolean)
              .join(' ')}
            actions={
              <Link to="/routines" className="text-sm font-medium hover:underline">
                All routines
              </Link>
            }
          >
            <PlanRows label={`What to do in ${next.name}`} exercises={next.exercises} changes={setChanges(plan, next.id)} />
          </Card>
        )
      }}
    </QueryView>
  )
}

const LIFTS_SHOWN = 8
const isReady = (lift: LiftStatus) => lift.nextTarget != null && addsWeight(lift.nextTarget.reason)

function NextLifts() {
  const lifts = useQuery(listLiftsOptions({ query: { person: usePerson() } }))
  return (
    <QueryView query={lifts}>
      {(all) => {
        // The ones ready for more weight first: those are the easiest progress to miss
        const targets = all
          .filter((lift) => lift.nextTarget != null)
          .sort((a, b) => Number(isReady(b)) - Number(isReady(a)))
        const ready = targets.filter(isReady).length
        return (
          <Card
            title="What to aim for next"
            note={
              ready > 0
                ? `${ready} ${ready === 1 ? 'lift is' : 'lifts are'} ready for more weight. The others get one more rep.`
                : 'No lift is ready for more weight yet, so go for one more rep.'
            }
            actions={
              <Link to="/exercises" className="text-sm font-medium hover:underline">
                All {targets.length} lifts
              </Link>
            }
          >
            <PlanRows
              label="What to aim for next"
              withoutSets
              exercises={targets.slice(0, LIFTS_SHOWN).map((lift) => ({ ...lift, sets: 0 }))}
            />
          </Card>
        )
      }}
    </QueryView>
  )
}
