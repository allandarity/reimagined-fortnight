import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { LiftComparison, WeekReport } from '../api/generated'
import { getWeekOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChangeBars } from '../components/charts/ChangeBars'
import { MuscleBars } from '../components/charts/MuscleBars'
import { Key } from '../components/charts/parts'
import { RecordBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Pair, Section } from '../components/ui/Section'
import { Stat, StatRow } from '../components/ui/Stat'
import { Improve, liftTips, muscleTips, NextWeekLink, useImprovements } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { NextUp } from '../features/NextUp'
import { NoTraining } from '../features/NoTraining'
import { PhotosDue } from '../features/PhotosDue'
import { SetBuckets, SetsPerDay, WeekPace, WeekTrends } from '../features/WeekCharts'
import { WeekPicker } from '../features/WeekPicker'
import { WeekStrip } from '../features/WeekStrip'
import { addDays, formatShortDay, formatWeek, toDay } from '../lib/dates'
import { describeRecord, formatDecimal, formatPercent, formatVolume, formatVolumeChange, formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'
import { changePercent } from '../lib/stats'

interface Props {
  /** Left out, it is the last week with a workout. */
  week?: string
  onWeek: (week: string) => void
}

export function WeekPage({ week, onWeek }: Props) {
  const person = usePerson()
  const report = useQuery({
    ...getWeekOptions({ query: { person, start: week } }),
    placeholderData: keepPreviousData,
  })
  return (
    <QueryView query={report}>
      {(data) => (data.firstWeek ? <Week report={data} onWeek={onWeek} /> : <NoTraining />)}
    </QueryView>
  )
}

function Week({ report, onWeek }: { report: WeekReport; onWeek: (week: string) => void }) {
  const today = toDay(new Date())
  const inProgress = report.start <= today && today <= report.end
  const isLast = report.start >= (report.lastWeek ?? report.start)
  return (
    <>
      <PageHeader
        title={formatWeek(report.start, report.end)}
        note={inProgress ? 'This week is still going, so the totals will rise.' : undefined}
        actions={
          <>
            <WeekPicker day={report.start} />
            <Button
              aria-label="Week before"
              disabled={report.start <= (report.firstWeek ?? report.start)}
              onClick={() => onWeek(addDays(report.start, -7))}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            <Button aria-label="Week after" disabled={isLast} onClick={() => onWeek(addDays(report.start, 7))}>
              <ChevronRight aria-hidden className="size-4" />
            </Button>
          </>
        }
      />
      {isLast && <PhotosDue />}
      <WeekStrip start={report.start} workouts={report.workouts} />
      <Headline report={report} />
      {isLast && <WeekTips />}
      {isLast && <NextUp />}
      <Section title="Strength">
        <Pair>
          <LiftChanges lifts={report.lifts} />
          <Records report={report} />
        </Pair>
      </Section>
      <Section title="Work done">
        <Pair>
          <Card
            title="Sets per muscle group"
            note={`Assisting muscles count for half a set. ${report.setTarget.min} or more a week is a solid amount for growth.`}
          >
            <MuscleBars rows={report.muscles} target={report.setTarget} />
          </Card>
          <div className="flex flex-col gap-6">
            <WeekPace report={report} />
            <SetsPerDay report={report} />
          </div>
        </Pair>
      </Section>
      <Section title="How you trained">
        <Pair>
          <SetBuckets
            title="Reps per set"
            note="Fewer reps with more weight builds strength, 6 to 12 suits growth."
            buckets={report.repZones}
            unit="reps"
          />
          {report.effort.length > 0 && (
            <SetBuckets
              title="Effort per set"
              note="RPE 10 is nothing left, 8 is two more reps in the tank. Sets without an RPE are left out."
              buckets={report.effort}
              unit="RPE"
            />
          )}
        </Pair>
      </Section>
      <Section title="Against other weeks" note="Pick a column to open that week.">
        <WeekTrends report={report} onWeek={onWeek} />
      </Section>
    </>
  )
}

const TIPS_PER_KIND = 2

/** The most useful few. Muscles and Exercises have the rest. */
function WeekTips() {
  const { lifts, muscles } = useImprovements()
  if (!lifts || !muscles) return null
  const tips = [
    ...muscleTips(muscles.rows, muscles.setTarget).slice(0, TIPS_PER_KIND),
    ...liftTips(lifts.filter((lift) => lift.advice?.action !== 'TRAIN_MORE_OFTEN')).slice(0, TIPS_PER_KIND),
  ]
  return <Improve tips={tips} actions={<NextWeekLink />} />
}

function Headline({ report }: { report: WeekReport }) {
  const { totals, typical } = report
  const count = (verdict: string) => report.lifts.filter((lift) => lift.comparison.verdict === verdict).length
  const parts = [
    { label: 'up', count: count('UP'), color: 'var(--accent)' },
    { label: 'level', count: count('SAME'), color: 'var(--level)' },
    { label: 'down', count: count('DOWN'), color: 'var(--down)' },
  ]
  return (
    <Card>
      <div className="flex flex-col gap-3">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-5xl font-bold [font-stretch:112%] sm:text-6xl">
            {totals.liftsImproved} of {totals.liftsCompared}
          </span>
          <span className="text-lg">lifts beat the last week you trained them</span>
        </p>
        {totals.liftsCompared > 0 && (
          <div className="flex flex-col gap-2">
            <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
              {parts
                .filter((part) => part.count > 0)
                .map((part) => (
                  <span key={part.label} style={{ flexGrow: part.count, background: part.color }} />
                ))}
            </div>
            <ul className="flex flex-wrap gap-x-5 text-sm text-muted">
              {parts.map((part) => (
                <li key={part.label} className="inline-flex items-center gap-2">
                  <Key color={part.color} mark="bar" />
                  {part.count} {part.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-line pt-4">
        <StatRow>
          <Stat
            label="Workouts"
            value={totals.workouts}
            context={`usually ${formatDecimal(typical.workouts)}`}
          />
          <Stat
            label="Working sets"
            value={formatWhole(totals.workingSets)}
            context={`usually ${formatWhole(typical.workingSets)}`}
          />
          <Stat
            label="Volume"
            value={formatVolume(totals.volumeKg)}
            context={`usually ${formatVolume(typical.volumeKg)}`}
          />
          <Stat
            label="Lifts with a record"
            value={totals.records}
            context={totals.averageRpe != null && `average RPE ${formatDecimal(totals.averageRpe)}`}
          />
        </StatRow>
      </div>
    </Card>
  )
}

const measures = [
  { value: 'strength', label: 'Strength' },
  { value: 'volume', label: 'Volume' },
] as const
type Measure = (typeof measures)[number]['value']

const notes: Record<Measure, string> = {
  strength: 'Change in estimated 1RM against the last week you trained the lift.',
  volume: 'Weight times reps against the last week you trained the lift.',
}

function LiftChanges({ lifts }: { lifts: LiftComparison[] }) {
  const [measure, setMeasure] = useState<Measure>('strength')
  if (lifts.length === 0) return <Card title="Lift by lift">No lifts this week.</Card>
  return (
    <Card
      title="Lift by lift"
      note={notes[measure]}
      actions={<Choice label="Compare" options={measures} value={measure} onChange={setMeasure} />}
    >
      {measure === 'strength' ? <StrengthChanges lifts={lifts} /> : <VolumeChanges lifts={lifts} />}
    </Card>
  )
}

function VolumeChanges({ lifts }: { lifts: LiftComparison[] }) {
  const changes = lifts
    .flatMap(({ exercise, comparison: { volumeKg, previousVolumeKg } }) => {
      const percent = changePercent(volumeKg, previousVolumeKg)
      return percent == null ? [] : [{ exercise, percent, kg: volumeKg - previousVolumeKg! }]
    })
    .sort((a, b) => b.kg - a.kg)
  return (
    <ChangeBars
      changes={changes.map(({ exercise, percent, kg }) => ({
        key: exercise.id,
        label: <LiftLink exercise={exercise} />,
        percent,
        value: formatVolumeChange(kg),
      }))}
    />
  )
}

function StrengthChanges({ lifts }: { lifts: LiftComparison[] }) {
  const measured = lifts.filter((lift) => lift.comparison.changePercent != null)
  const others = lifts.filter((lift) => lift.comparison.changePercent == null)
  return (
    <>
      <ChangeBars
        changes={measured.map(({ exercise, comparison }) => ({
          key: exercise.id,
          label: <LiftLink exercise={exercise} />,
          percent: comparison.changePercent ?? 0,
          value: formatPercent(comparison.changePercent ?? 0),
        }))}
      />
      {others.length > 0 && (
        <ul className="flex flex-col border-t border-line pt-3 text-sm">
          {others.map(({ exercise, comparison }) => (
            <li key={exercise.id} className="flex justify-between gap-3 py-1">
              <LiftLink exercise={exercise} className="truncate" />
              <span className="shrink-0 text-muted">{withoutEstimate[comparison.verdict]}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

const withoutEstimate = {
  UP: 'better top set',
  SAME: 'level',
  DOWN: 'lighter top set',
  FIRST: 'first time',
}

function Records({ report }: { report: WeekReport }) {
  const byLift = Map.groupBy(report.records, (record) => record.exercise.id)
  return (
    <Card title="Personal records">
      {report.records.length === 0 ? (
        <p className="text-sm text-muted">None this week.</p>
      ) : (
        <ul className="flex flex-col gap-3 text-sm">
          {[...byLift.values()].map((records) => (
            <li key={records[0]!.exercise.id} className="flex flex-col gap-0.5">
              <span className="flex justify-between gap-3">
                <LiftLink exercise={records[0]!.exercise} className="font-medium" />
                <span className="shrink-0 text-muted">
                  {[...new Set(records.map((record) => formatShortDay(record.date)))].join(', ')}
                </span>
              </span>
              {records.map((record) => {
                const { title, detail } = describeRecord(record)
                return (
                  <RecordBadge key={`${record.workoutId} ${record.kind}`}>
                    {title} <span className="font-normal text-muted">{detail}</span>
                  </RecordBadge>
                )
              })}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
