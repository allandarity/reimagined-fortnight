import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { Exercise, LiftStatus, MuscleGroup, MuscleHistory, Trend } from '../api/generated'
import { getMuscleHistoryOptions, listExercisesOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { Card } from '../components/ui/Card'
import { Browse } from '../components/ui/Cockpit'
import { Choice } from '../components/ui/Choice'
import { Input } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Table } from '../components/ui/Table'
import { Improve, liftTips, muscleTips } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { LiftPanel } from '../features/LiftPanel'
import { byMuscle, LiftList, LiftsOnAMap, MuscleCard, MuscleList, MuscleTable } from '../features/LiftViews'
import { useNextWeek } from '../features/NextWeek'
import { NoTraining } from '../features/NoTraining'
import { formatDay, type Range } from '../lib/dates'
import { formatEstimate, formatWeight, formatWhole, muscleName, muscles, plural } from '../lib/format'
import { usePerson } from '../lib/person'
import { useWide } from '../lib/view'

const views = [
  { value: 'current', label: 'Current' },
  { value: 'climbing', label: 'Climbing' },
  { value: 'holding', label: 'Holding' },
  { value: 'slipping', label: 'Slipping' },
  { value: 'all', label: 'Every exercise' },
] as const
export type LiftView = (typeof views)[number]['value']
export const isLiftView = (value: unknown): value is LiftView => views.some((view) => view.value === value)

const trendOf: Partial<Record<LiftView, Trend>> = { climbing: 'CLIMBING', holding: 'HOLDING', slipping: 'SLIPPING' }

const displays = [
  { value: 'list', label: 'List' },
  { value: 'map', label: 'Map' },
] as const
export type LiftDisplay = (typeof displays)[number]['value']
export const isLiftDisplay = (value: unknown): value is LiftDisplay => displays.some((display) => display.value === value)
export const isMuscle = (value: unknown): value is MuscleGroup => muscles.some((muscle) => muscle === value)

export interface LiftFilters {
  show?: LiftView
  as?: LiftDisplay
  muscle?: MuscleGroup
  /** The one beside the list. */
  lift?: string
  /** How far back its charts go. */
  range?: Range
}

interface Props {
  filters: LiftFilters
  onFilters: (filters: LiftFilters) => void
}

export function ExercisesPage({ filters, onFilters }: Props) {
  const [search, setSearch] = useState('')
  const { show = 'current', as = 'list' } = filters
  return (
    <>
      <PageHeader
        title="Exercises"
        note={
          show === 'all'
            ? 'Everything you have ever logged.'
            : 'Trained in the last six weeks. Strength compares the best of your last four sessions with the best of the four before, volume your last four weeks with the four before.'
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        {show !== 'all' && (
          <Choice label="Show as" options={displays} value={as} onChange={(value) => onFilters({ ...filters, as: value })} />
        )}
        <Choice label="Show" options={views} value={show} onChange={(value) => onFilters({ ...filters, show: value })} />
        <Input
          type="search"
          aria-label="Search exercises or muscles"
          placeholder="Search exercises or muscles"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full sm:w-64"
        />
      </div>
      {show === 'all' ? (
        <AllExercises search={search} />
      ) : (
        <CurrentLifts
          search={search}
          trend={trendOf[show]}
          as={as}
          filters={filters}
          onFilters={onFilters}
        />
      )}
    </>
  )
}

function matches(search: string, exercise: { name: string; primaryMuscle: Exercise['primaryMuscle'] }) {
  const text = `${exercise.name} ${muscleName(exercise.primaryMuscle)}`.toLowerCase()
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

function Tips({ lifts, history, muscle }: { lifts: LiftStatus[]; history: MuscleHistory; muscle?: MuscleGroup }) {
  const plan = useNextWeek()
  if (!muscle) return <Improve tips={liftTips(lifts)} />
  if (plan.isPending) return null
  const [row, about] = [
    history.rows.filter((each) => each.muscle === muscle),
    lifts.filter((lift) => lift.exercise.primaryMuscle === muscle),
  ]
  return (
    <Improve
      key={muscle}
      title={`What to improve for ${muscleName(muscle).toLowerCase()}`}
      tips={[...muscleTips(row, history.setTarget, plan.data), ...liftTips(about)]}
    />
  )
}

interface CurrentProps extends Props {
  search: string
  trend?: Trend
  as: LiftDisplay
}

function CurrentLifts({ search, trend, as, filters, onFilters }: CurrentProps) {
  const { muscle, range = '6m' } = filters
  const onMuscle = (picked?: MuscleGroup) => onFilters({ ...filters, muscle: picked, lift: undefined })
  const onLift = (id: string) => onFilters({ ...filters, lift: id })
  const person = usePerson()
  const wide = useWide()
  const lifts = useQuery(listLiftsOptions({ query: { person } }))
  const sets = useQuery(getMuscleHistoryOptions({ query: { person, weeks: 13 } }))
  return (
    <QueryView<unknown> query={lifts.data ? sets : lifts}>
      {() => {
        const [all, history] = [lifts.data, sets.data]
        if (!all || !history) return null
        if (history.weeks.length === 0) return <NoTraining />
        if (all.length === 0) {
          return <p className="text-muted">Nothing with a weight in the last six weeks. The rest is under "Every exercise".</p>
        }
        const shown = all.filter(
          (lift) =>
            (!trend || lift.trend === trend) &&
            matches(search, lift.exercise),
        )
        const groups = byMuscle(shown, history)
        const muscleRow = <MuscleList groups={byMuscle(all, history)} history={history} picked={muscle} onPick={onMuscle} />
        if (shown.length === 0) {
          return (
            <>
              {muscle && muscleRow}
              <p className="text-muted">No lifts match.</p>
            </>
          )
        }
        const ofMuscle = muscle ? groups.filter((group) => group.muscle === muscle) : groups
        const tips = <Tips lifts={all} history={history} muscle={muscle} />
        if (as === 'map') {
          return (
            <>
              {tips}
              {muscleRow}
              <LiftsOnAMap lifts={ofMuscle.flatMap((group) => group.lifts)} />
            </>
          )
        }
        if (!wide) {
          return (
            <>
              {tips}
              {muscleRow}
              <Card className="max-sm:px-1">
                <LiftList groups={ofMuscle} history={history} />
              </Card>
            </>
          )
        }
        const lift = shown.find(({ exercise }) => exercise.id === filters.lift)
        return (
          <Browse
            label="Muscles"
            list={
              <LiftList groups={groups} history={history} picked={lift?.exercise.id ?? muscle} onLift={onLift} onMuscle={onMuscle} />
            }
          >
            {lift ? (
              <LiftPanel
                key={lift.exercise.id}
                lift={lift}
                range={range}
                onRange={(value) => onFilters({ ...filters, range: value })}
              />
            ) : (
              <>
                {tips}
                {muscle && ofMuscle.length === 0 ? (
                  <p className="text-muted">No lifts match.</p>
                ) : muscle ? (
                  ofMuscle.map((group) => <MuscleCard key={group.muscle} group={group} history={history} />)
                ) : (
                  <MuscleTable groups={groups} history={history} onPick={onMuscle} />
                )}
              </>
            )}
          </Browse>
        )
      }}
    </QueryView>
  )
}

const sorts = [
  { value: 'sessions', label: 'Most trained' },
  { value: 'recent', label: 'Most recent' },
  { value: 'name', label: 'Name' },
] as const
type Sort = (typeof sorts)[number]['value']

const compare: Record<Sort, (a: Exercise, b: Exercise) => number> = {
  sessions: (a, b) => b.sessions - a.sessions,
  recent: (a, b) => b.lastTrained.localeCompare(a.lastTrained),
  name: (a, b) => a.name.localeCompare(b.name),
}

function AllExercises({ search }: { search: string }) {
  const exercises = useQuery(listExercisesOptions({ query: { person: usePerson() } }))
  const [sort, setSort] = useState<Sort>('sessions')
  return (
    <QueryView query={exercises}>
      {(all) => {
        if (all.length === 0) return <NoTraining />
        const shown = all.filter((exercise) => matches(search, exercise)).sort(compare[sort])
        return (
          <Card
            title={plural(shown.length, 'exercise')}
            actions={<Choice label="Sort by" options={sorts} value={sort} onChange={setSort} />}
          >
            <Table
              caption="Every exercise"
              rows={shown}
              rowKey={(exercise) => exercise.id}
              columns={[
                { header: 'Exercise', cell: (exercise) => <LiftLink exercise={exercise} className="font-medium" /> },
                { header: 'Muscle', cell: (exercise) => muscleName(exercise.primaryMuscle) },
                { header: 'Sessions', numeric: true, cell: (exercise) => formatWhole(exercise.sessions) },
                { header: 'Sets', numeric: true, cell: (exercise) => formatWhole(exercise.workingSets) },
                {
                  header: 'Heaviest',
                  numeric: true,
                  cell: (exercise) => (exercise.heaviestKg == null ? '–' : formatWeight(exercise.heaviestKg)),
                },
                {
                  header: 'Best est. 1RM',
                  numeric: true,
                  cell: (exercise) => (exercise.bestE1rmKg == null ? '–' : formatEstimate(exercise.bestE1rmKg)),
                },
                { header: 'Last trained', numeric: true, cell: (exercise) => formatDay(exercise.lastTrained) },
              ]}
            />
          </Card>
        )
      }}
    </QueryView>
  )
}
