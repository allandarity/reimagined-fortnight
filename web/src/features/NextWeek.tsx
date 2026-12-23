import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import type { SuggestedExercise, WeekPlan } from '../api/generated'
import { getNextWeekOptions } from '../api/generated/@tanstack/react-query.gen'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { QueryView } from '../components/ui/QueryView'
import { Pair, Section } from '../components/ui/Section'
import { formatWeek, formatWeekday } from '../lib/dates'
import { addsWeight, formatDecimal, formatTarget, muscleName } from '../lib/format'
import { usePerson } from '../lib/person'
import { Improve, shortAdvice, type Tip, useImprovements } from './Improve'
import { LiftLink } from './LiftLink'

/** Next week as it could be: the usual routines, with the sets where they are needed. */
export function NextWeek() {
  const plan = useQuery(getNextWeekOptions({ query: { person: usePerson() } }))
  return <QueryView query={plan}>{(week) => week.workouts.length > 0 && <Plan plan={week} />}</QueryView>
}

const difference = ({ sets, usualSets }: SuggestedExercise) => sets - usualSets

function Plan({ plan }: { plan: WeekPlan }) {
  const { lifts = [] } = useImprovements()
  // A link to here arrives before the plan does, so the browser found nothing to scroll to
  const section = useRef<HTMLDivElement>(null)
  const wanted = useLocation().hash === 'next-week'
  useEffect(() => {
    if (wanted) section.current?.scrollIntoView()
  }, [wanted])
  const advice = new Map(lifts.map((lift) => [lift.exercise.id, shortAdvice(lift)]))
  const heavier = new Set(
    plan.workouts.flatMap(({ exercises }) =>
      exercises.filter(({ nextTarget }) => nextTarget && addsWeight(nextTarget.reason)).map(({ exercise }) => exercise.id),
    ),
  ).size
  return (
    <div id="next-week" ref={section} className="scroll-mt-4">
      <Section
        title={`Next week, ${formatWeek(plan.start, plan.end)}`}
        note={`A suggestion: your usual number of workouts on your usual days, your routines in turn. Weights and reps are for your heaviest sets. ${
          heavier > 0 ? `${heavier} ${heavier === 1 ? 'exercise goes' : 'exercises go'} up in weight.` : ''
        }`}
      >
        <ol aria-label="Next week" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plan.workouts.map(({ date, routine, exercises }) => (
            <li key={date} className="flex">
              <Card
                className="w-full"
                title={
                  <Link to="/routines/$id" params={{ id: routine.id }} className="hover:underline">
                    {routine.name}
                  </Link>
                }
                note={formatWeekday(date)}
              >
                <ol className="flex flex-col text-sm">
                  {exercises.map((planned) => (
                    <Line key={planned.exercise.id} planned={planned} advice={advice.get(planned.exercise.id)} />
                  ))}
                </ol>
              </Card>
            </li>
          ))}
        </ol>
        <Pair>
          <Improve title="Why these changes" tips={changes(plan)} />
          <Card title="What your muscles get" note="Sets in this plan, against the same routines without the changes.">
            <UsualBars
              rows={plan.muscles
                .filter((muscle) => muscle.hasTarget)
                .map(({ muscle, sets, usualSets }) => ({
                  key: muscle,
                  label: muscleName(muscle),
                  value: sets,
                  usual: usualSets,
                }))}
              format={formatDecimal}
              valueLabel="In this plan"
              usualLabel="Without changes"
              target={{ ...plan.setTarget, label: `${plan.setTarget.min}–${plan.setTarget.max} sets` }}
            />
          </Card>
        </Pair>
      </Section>
    </div>
  )
}

function Line({ planned, advice }: { planned: SuggestedExercise; advice?: string }) {
  const { exercise, sets, nextTarget } = planned
  const change = difference(planned)
  return (
    <li className="flex flex-col border-b border-line py-2 last:border-0">
      <span className="flex justify-between gap-3">
        <span className="min-w-0">
          <span className="text-muted tabular-nums">{sets} ×</span> <LiftLink exercise={exercise} />
          {change !== 0 && (
            <strong className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">
              {change > 0 ? `+${change}` : `−${-change}`} set
            </strong>
          )}
        </span>
        {nextTarget && (
          <span className="shrink-0 text-right tabular-nums">
            {formatTarget(nextTarget)}
            {addsWeight(nextTarget.reason) && <span className="block text-muted">more weight</span>}
          </span>
        )}
      </span>
      {advice && <span className="text-muted">{advice}</span>}
    </li>
  )
}

/** The changes per muscle, because that is what they are for. */
function changes({ workouts, muscles, setTarget }: WeekPlan): Tip[] {
  const changed = workouts.flatMap(({ exercises }) => exercises).filter((planned) => difference(planned) !== 0)
  return [...Map.groupBy(changed, ({ exercise }) => exercise.primaryMuscle)].map(([muscle]) => {
    const { sets, usualSets } = muscles.find((each) => each.muscle === muscle)!
    const more = sets > usualSets
    return {
      key: muscle,
      title: `${more ? 'More' : 'Fewer'} sets for ${muscleName(muscle).toLowerCase()}`,
      why: more
        ? `Your routines give ${formatDecimal(usualSets)} a week and this plan ${formatDecimal(sets)}. ${
            sets < setTarget.min
              ? `That is still under ${setTarget.min}, but adding a set or two at a time is easier to recover from.`
              : `From ${setTarget.min} on, muscles grow clearly better.`
          }`
        : `Your routines give ${formatDecimal(usualSets)} a week. Past ${setTarget.max} each extra set adds little.`,
    }
  })
}
