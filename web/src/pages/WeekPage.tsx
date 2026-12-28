import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { LiftComparison, WeekReport } from '../api/generated'
import { getWeekOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChangeBars } from '../components/charts/ChangeBars'
import { MiniBars } from '../components/charts/MiniBars'
import { MuscleBars } from '../components/charts/MuscleBars'
import { RecordBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Cockpit, WithRail } from '../components/ui/Cockpit'
import { OneOf } from '../components/ui/OneOf'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { NextGoals } from '../features/GoalCards'
import { useGoals } from '../features/goals'
import { useGoalVersion } from '../features/GoalVersions'
import { Improve, liftTips, muscleTips, NextWeekLink, useLifts, useMuscles } from '../features/Improve'
import { LiftLink } from '../features/LiftLink'
import { NextUp } from '../features/NextUp'
import { useNextWeek } from '../features/NextWeek'
import { NoTraining } from '../features/NoTraining'
import { PhotosDue } from '../features/PhotosDue'
import { Reminders } from '../features/Reminder'
import { useRoutines } from '../features/Routines'
import { SetBuckets, SetsPerDay, useWeeks, WeekChart, type WeekMeasure, WeekPace, weekShape } from '../features/WeekCharts'
import { WeekPicker } from '../features/WeekPicker'
import { WeekStrip } from '../features/WeekStrip'
import { useOwnWeights, WeightDue } from '../features/WeightDue'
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
  // On a phone all of this is above the numbers
  const above = [useOwnWeights(), useLifts(), useMuscles(), useNextWeek(), useRoutines(), useGoals()]
  return (
    <QueryView query={report} waitFor={above}>
      {(data) => (data.firstWeek ? <Week report={data} onWeek={onWeek} /> : <NoTraining />)}
    </QueryView>
  )
}

function Week({ report, onWeek }: { report: WeekReport; onWeek: (week: string) => void }) {
  const today = toDay(new Date())
  const inProgress = report.start <= today && today <= report.end
  const isLast = report.start >= (report.lastWeek ?? report.start)
  const [version] = useGoalVersion()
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
      {isLast && (
        <Reminders>
          <PhotosDue />
          <WeightDue />
        </Reminders>
      )}
      <WeekStrip start={report.start} workouts={report.workouts} />
      {isLast ? (
        <WithRail
          rail={
            <>
              <WeekTips />
              {version === 'charts' && <NextGoals />}
              <NextUp />
            </>
          }
        >
          <Numbers report={report} onWeek={onWeek} />
        </WithRail>
      ) : (
        <Numbers report={report} onWeek={onWeek} />
      )}
    </>
  )
}

const TIPS_PER_KIND = 2

/** The most useful few. Muscles and Exercises have the rest. */
function WeekTips() {
  const lifts = useLifts().data
  const muscles = useMuscles().data
  const plan = useNextWeek().data
  if (!lifts || !muscles) return null
  const tips = [
    ...muscleTips(muscles.rows, muscles.setTarget, plan).slice(0, TIPS_PER_KIND),
    ...liftTips(lifts).slice(0, TIPS_PER_KIND),
  ]
  return <Improve tips={tips} actions={<NextWeekLink />} />
}

function Numbers({ report, onWeek }: { report: WeekReport; onWeek: (week: string) => void }) {
  const { totals, typical, lifts, muscles, setTarget } = report
  const weeks = useWeeks(report, 16, 4) ?? []
  const count = (verdict: string) => lifts.filter((lift) => lift.comparison.verdict === verdict).length
  const shape = (measure: WeekMeasure) => (
    <MiniBars values={weekShape(weeks, measure)} current={weeks.findIndex((week) => week.start === report.start)} />
  )
  const chart = (measure: WeekMeasure) =>
    weeks.length > 0 && <WeekChart measure={measure} weeks={weeks} current={report.start} onWeek={onWeek} />
  return (
    <Cockpit
      label="This week in numbers"
      tiles={[
        {
          key: 'lifts',
          label: 'Lifts up on last time',
          value: `${totals.liftsImproved} of ${totals.liftsCompared}`,
          context: `${count('SAME')} level, ${count('DOWN')} down`,
          shape: shape('lifts'),
          content: (
            <>
              <Card title="Lift by lift" help="Change in estimated 1RM against the last week you trained the lift.">
                {lifts.length === 0 ? 'No lifts this week.' : <StrengthChanges lifts={lifts} />}
              </Card>
              {chart('lifts')}
            </>
          ),
        },
        {
          key: 'volume',
          label: 'Volume',
          value: formatVolume(totals.volumeKg),
          context: `usually ${formatVolume(typical.volumeKg)}`,
          shape: shape('volume'),
          content: (
            <>
              <Card title="Volume by lift" help="Weight times reps against the last week you trained the lift.">
                <VolumeChanges lifts={lifts} />
              </Card>
              {chart('volume')}
            </>
          ),
        },
        {
          key: 'sets',
          label: 'Working sets',
          value: formatWhole(totals.workingSets),
          context: `usually ${formatWhole(typical.workingSets)}, in ${formatDecimal(typical.workouts)} workouts`,
          shape: shape('sets'),
          content: (
            <>
              <OneOf
                label="Show"
                options={[
                  { key: 'pace', label: 'So far', content: <WeekPace report={report} /> },
                  { key: 'days', label: 'Per day', content: <SetsPerDay report={report} /> },
                ]}
              />
              {chart('sets')}
              {chart('time')}
            </>
          ),
        },
        {
          key: 'muscles',
          label: `Muscles at ${setTarget.min} sets`,
          value: `${muscles.filter((muscle) => muscle.sets >= setTarget.min).length} of ${muscles.length}`,
          context: `usually ${muscles.filter((muscle) => muscle.typicalSets >= setTarget.min).length}`,
          content: (
            <Card
              title="Sets per muscle group"
              help={`Assisting muscles count for half a set. ${setTarget.min} or more a week is a solid amount for growth.`}
            >
              <MuscleBars rows={muscles} target={setTarget} />
            </Card>
          ),
        },
        {
          key: 'effort',
          label: 'Average RPE',
          value: totals.averageRpe == null ? '–' : formatDecimal(totals.averageRpe),
          context: 'effort and reps',
          content: (
            <>
              {report.effort.length > 0 && (
                <SetBuckets
                  title="Effort per set"
                  help="RPE 10 is nothing left, 8 is two more reps in the tank. Sets without an RPE are left out."
                  buckets={report.effort}
                  unit="RPE"
                />
              )}
              <SetBuckets
                title="Reps per set"
                help="Fewer reps with more weight builds strength, 6 to 12 suits growth."
                buckets={report.repZones}
                unit="reps"
              />
            </>
          ),
        },
        {
          key: 'records',
          label: 'Lifts with a record',
          value: totals.records,
          context: `${report.records.length} in total`,
          shape: weeks.length > 1 && (
            <MiniBars values={weeks.map((week) => week.records)} current={weeks.findIndex((week) => week.start === report.start)} />
          ),
          content: <Records report={report} />,
        },
      ]}
    />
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
