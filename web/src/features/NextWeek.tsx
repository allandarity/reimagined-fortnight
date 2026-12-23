import { Link } from '@tanstack/react-router'
import type { SuggestedExercise, WeekPlan } from '../api/generated'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { Pair } from '../components/ui/Section'
import { formatWeek, formatWeekday } from '../lib/dates'
import { formatDecimal, muscleName } from '../lib/format'
import { sum } from '../lib/stats'
import { Improve, type Tip } from './Improve'

const difference = ({ sets, usualSets }: SuggestedExercise) => sets - usualSets

/** Which routine on which day, and what the changes in the cards do for each muscle. */
export function NextWeek({ plan }: { plan: WeekPlan }) {
  return (
    <>
      <Card
        title={`Next week, ${formatWeek(plan.start, plan.end)}`}
        help="A suggestion: your usual number of workouts on your usual days, your routines in turn."
      >
        <ol aria-label="Next week" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
          {plan.workouts.map(({ date, routine, exercises }) => (
            <li key={date} className="flex flex-col rounded-lg bg-well px-3 py-2 text-sm">
              <span className="text-muted">{formatWeekday(date)}</span>
              <Link to="/routines/$id" params={{ id: routine.id }} className="text-base font-semibold hover:underline">
                {routine.name}
              </Link>
              <span className="text-muted">{sum(exercises.map(({ sets }) => sets))} sets</span>
            </li>
          ))}
        </ol>
      </Card>
      <Pair>
        <Improve title="Why these changes" tips={changes(plan)} />
        <Card title="What your muscles get" help="Sets in this plan, against the same routines without the changes.">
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
    </>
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
