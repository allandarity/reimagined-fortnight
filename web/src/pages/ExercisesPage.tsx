import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { Exercise, LiftStatus, Trend } from '../api/generated'
import { listExercisesOptions, listLiftsOptions } from '../api/generated/@tanstack/react-query.gen'
import { Sparkline } from '../components/charts/Sparkline'
import { TrendBadge } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Input } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Table } from '../components/ui/Table'
import { Improve, liftTips, useImprovements } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { LiftsByMuscle, LiftsOnAMap } from '../features/LiftViews'
import { NoTraining } from '../features/NoTraining'
import { useVersion } from '../features/Versions'
import { formatDay } from '../lib/dates'
import { addsWeight, formatEstimate, formatTarget, formatWeight, formatWhole, muscleName } from '../lib/format'
import { usePerson } from '../lib/person'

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

const versions = [
  { value: 'cards', label: 'Cards' },
  { value: 'muscles', label: 'By muscle' },
  { value: 'map', label: 'Map' },
] as const
type Version = (typeof versions)[number]['value']

export function ExercisesPage({ view, onView }: { view: LiftView; onView: (view: LiftView) => void }) {
  const [search, setSearch] = useState('')
  const [version, versionSwitch] = useVersion('exercises', versions)
  return (
    <>
      {view !== 'all' && versionSwitch}
      <PageHeader
        title="Exercises"
        note={
          view === 'all'
            ? 'Everything you have ever logged.'
            : 'Trained in the last six weeks. The trend compares your last three sessions with the three before.'
        }
      />
      {view !== 'all' && <StuckLifts />}
      <div className="flex flex-wrap items-center gap-3">
        <Choice label="Show" options={views} value={view} onChange={onView} />
        <Input
          type="search"
          aria-label="Search exercises or muscles"
          placeholder="Search exercises or muscles"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full sm:w-64"
        />
      </div>
      {view === 'all' ? <AllExercises search={search} /> : <CurrentLifts search={search} trend={trendOf[view]} version={version} />}
    </>
  )
}

function matches(search: string, exercise: { name: string; primaryMuscle: Exercise['primaryMuscle'] }) {
  const text = `${exercise.name} ${muscleName(exercise.primaryMuscle)}`.toLowerCase()
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

function StuckLifts() {
  const { lifts } = useImprovements()
  return lifts && lifts.length > 0 && <Improve tips={liftTips(lifts)} />
}

function CurrentLifts({ search, trend, version }: { search: string; trend?: Trend; version: Version }) {
  const { muscles } = useImprovements()
  const lifts = useQuery(listLiftsOptions({ query: { person: usePerson() } }))
  return (
    <QueryView query={lifts}>
      {(all) => {
        if (all.length === 0) return <NoTraining />
        const shown = all.filter((lift) => (!trend || lift.trend === trend) && matches(search, lift.exercise))
        if (shown.length === 0) return <p className="text-muted">No lifts match.</p>
        if (version === 'map') return <LiftsOnAMap lifts={shown} />
        if (version === 'muscles') return muscles && <LiftsByMuscle lifts={shown} history={muscles} />
        return (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((lift) => (
              <li key={lift.exercise.id} className="flex">
                <LiftCard lift={lift} />
              </li>
            ))}
          </ul>
        )
      }}
    </QueryView>
  )
}

function LiftCard({ lift }: { lift: LiftStatus }) {
  const target = lift.nextTarget
  return (
    <Card title={<LiftLink exercise={lift.exercise} />} note={muscleName(lift.exercise.primaryMuscle)} className="w-full">
      <div className="mt-auto flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-semibold">
            {lift.currentE1rmKg == null ? '–' : formatEstimate(lift.currentE1rmKg)}
          </p>
          <p className="text-sm text-muted">estimated 1RM</p>
        </div>
        <Sparkline values={lift.recent} />
      </div>
      <TrendBadge trend={lift.trend} changePercent={lift.changePercent} />
      <p className="border-t border-line pt-3 text-sm">
        {target ? (
          <>
            <span className="text-muted">{addsWeight(target.reason) ? 'Go heavier: ' : 'Next: '}</span>
            <strong className="font-semibold">{formatTarget(target)}</strong>
          </>
        ) : (
          <span className="text-muted">No weighted sets last time.</span>
        )}
      </p>
    </Card>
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
            title={`${shown.length} exercises`}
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
