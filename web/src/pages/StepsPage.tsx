import { useMutation } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { errorText } from '../api/errors'
import type { StepDay, StepDiary } from '../api/generated'
import { deleteStepsMutation } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { GoalColumns, goalColumnsLegend } from '../components/charts/GoalColumns'
import { MiniBars } from '../components/charts/MiniBars'
import { Legend } from '../components/charts/parts'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Cockpit, WithRail } from '../components/ui/Cockpit'
import { Field, Input } from '../components/ui/Field'
import { EmptyState, ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Table } from '../components/ui/Table'
import { Improve } from '../features/Improve'
import { StepGoalDialog } from '../features/StepGoalDialog'
import { averageOf, byWeek, byWeekday, countReached, lowestWeekday, stepTips, streakOf, useSteps, useStepsChanged, verdictOf } from '../features/steps'
import { StepsInput, useStepsInput } from '../features/StepsForm'
import { addDays, EARLIEST_DAY, formatDay, formatShortDay, formatWeekday, toDay, weekStart } from '../lib/dates'
import { formatSetChange, formatWhole, plural } from '../lib/format'
import { usePerson } from '../lib/person'

export function StepsPage() {
  const person = usePerson()
  const steps = useSteps()
  const [changing, setChanging] = useState(false)
  const goal = steps.data?.goal
  return (
    <>
      <PageHeader
        title="Steps"
        note={goal ? `${person ? 'The' : 'Your'} goal is ${formatWhole(goal)} a day.` : undefined}
        actions={!person && goal && <Button onClick={() => setChanging(true)}>Change goal</Button>}
      />
      <QueryView query={steps}>
        {(diary) => (
          <>
            {!person && !diary.goal && (
              <EmptyState
                title="How many steps do you want to walk each day?"
                action={
                  <Button look="primary" onClick={() => setChanging(true)}>
                    Set a daily goal
                  </Button>
                }
              >
                With a goal, every day you fill in counts as reached or missed.
              </EmptyState>
            )}
            {!person && <FillIn />}
            {diary.days.length > 0 ? (
              <WithRail rail={!person && diary.goal ? <Improve tips={stepTips(diary)} /> : null}>
                <Numbers diary={diary} />
              </WithRail>
            ) : (
              <p className="text-muted">{person ? 'No steps yet.' : 'The first day you fill in starts the chart.'}</p>
            )}
          </>
        )}
      </QueryView>
      {changing && <StepGoalDialog goal={goal} onClose={() => setChanging(false)} />}
    </>
  )
}

function FillIn() {
  const today = toDay(new Date())
  const [date, setDate] = useState(today)
  const { save, submit, input } = useStepsInput(date)
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field label="Steps">
          <StepsInput className="w-32" {...input} />
        </Field>
        <Field label="Day">
          <Input
            type="date"
            required
            min={EARLIEST_DAY}
            max={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Button type="submit" look="primary" disabled={save.isPending} className="h-10">
          Save steps
        </Button>
        <p className="basis-full text-sm text-muted">The total of a day. Saving a day again replaces it.</p>
      </form>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </Card>
  )
}

const WEEKS = 26

function Numbers({ diary: { days, goal } }: { diary: StepDiary }) {
  const weeks = byWeek(days, WEEKS)
  const week = weeks.at(-1)!
  const before = weeks.at(-2)?.days ?? []
  const when = week.start === weekStart(toDay(new Date())) ? 'this week' : `week of ${formatShortDay(week.start)}`
  const { reached, of } = countReached(week.days)
  const streak = streakOf(days)
  const average = averageOf(week.days)
  const change = average && averageOf(before) ? `, ${formatSetChange(average - averageOf(before))} on the week before` : ''
  const lowest = lowestWeekday(days)
  return (
    <Cockpit
      label="Steps in numbers"
      tiles={[
        {
          key: 'days',
          label: 'Days at the goal',
          value: of > 0 ? `${reached} of ${of}` : '–',
          context: goal ? `${when}${streak > 1 ? `, ${streak} in a row now` : ''}` : 'no goal yet',
          shape: <MiniBars values={weeks.map((each) => countReached(each.days).reached)} />,
          content: (
            <>
              <DayChart days={days} />
              <Days days={days} />
            </>
          ),
        },
        {
          key: 'average',
          label: 'Average a day',
          value: average ? formatWhole(average) : '–',
          context: `${when}${change}`,
          shape: <MiniBars values={weeks.map((each) => averageOf(each.days))} />,
          content: <WeekAverages weeks={weeks} goal={goal} />,
        },
        lowest && {
          key: 'weekday',
          label: 'Lowest weekday',
          value: lowest.label,
          context: `${formatWhole(lowest.average)} on average`,
          content: <Weekdays days={days} goal={goal} />,
        },
      ]}
    />
  )
}

const DAYS_SHOWN = 28

function DayChart({ days }: { days: StepDay[] }) {
  const last = days.at(-1)!.date
  const from = days[0]!.date > addDays(last, 1 - DAYS_SHOWN) ? days[0]!.date : addDays(last, 1 - DAYS_SHOWN)
  const byDate = new Map(days.map((day) => [day.date, day]))
  const shown = Array.from({ length: DAYS_SHOWN }, (_, index) => addDays(from, index)).filter((date) => date <= last)
  const { reached, of } = countReached(days.filter(({ date }) => date >= from))
  return (
    <ChartCard
      title="Day by day"
      note={of > 0 ? `${reached} of the ${of} days filled in since ${formatShortDay(from)} got to the goal of that day.` : undefined}
      legend={<Legend items={goalColumnsLegend} />}
      rows={shown.flatMap((date) => byDate.get(date) ?? []).toReversed()}
      rowKey={(day) => day.date}
      columns={[
        { header: 'Day', cell: (day) => formatWeekday(day.date) },
        { header: 'Steps', numeric: true, cell: (day) => formatWhole(day.steps) },
        { header: 'Goal', numeric: true, cell: (day) => (day.goal ? formatWhole(day.goal) : '–') },
        { header: 'Result', cell: verdictOf },
      ]}
    >
      <GoalColumns
        valueLabel="steps"
        format={formatWhole}
        points={shown.map((date) => {
          const day = byDate.get(date)
          return {
            key: date,
            label: formatShortDay(date),
            title: formatWeekday(date),
            value: day?.steps ?? null,
            goal: day?.goal ?? null,
            reached: day?.reached === true,
            verdict: day && verdictOf(day),
          }
        })}
      />
    </ChartCard>
  )
}

function WeekAverages({ weeks, goal }: { weeks: ReturnType<typeof byWeek>; goal?: number | null }) {
  const reachedIn = (days: StepDay[]) => {
    const { reached, of } = countReached(days)
    return of > 0 ? `${reached} of ${of}` : '–'
  }
  return (
    <ChartCard
      title="Average a day, per week"
      note={goal ? `The line is the goal now, ${formatWhole(goal)}.` : undefined}
      help="Over the days you filled in. Today counts once it gets to the goal."
      rows={weeks.toReversed()}
      rowKey={(week) => week.start}
      columns={[
        { header: 'Week of', cell: (week) => formatShortDay(week.start) },
        { header: 'Average', numeric: true, cell: (week) => (averageOf(week.days) ? formatWhole(averageOf(week.days)) : '–') },
        { header: 'At the goal', numeric: true, cell: (week) => reachedIn(week.days) },
      ]}
    >
      <Columns
        valueLabel="steps a day"
        format={formatWhole}
        reference={goal ?? undefined}
        points={weeks.map((week) => ({
          key: week.start,
          label: formatShortDay(week.start),
          title: `Week of ${formatShortDay(week.start)}`,
          value: averageOf(week.days),
          details: [{ label: 'days at the goal', value: reachedIn(week.days) }],
        }))}
      />
    </ChartCard>
  )
}

function Weekdays({ days, goal }: { days: StepDay[]; goal?: number | null }) {
  const rows = byWeekday(days)
  return (
    <ChartCard
      title="Average per weekday"
      note={goal ? `The last eight weeks. The line is the goal now, ${formatWhole(goal)}.` : 'The last eight weeks.'}
      rows={rows}
      rowKey={(row) => row.label}
      columns={[
        { header: 'Weekday', cell: (row) => row.label },
        { header: 'Average', numeric: true, cell: (row) => (row.times ? formatWhole(row.average) : '–') },
        { header: 'Filled in', numeric: true, cell: (row) => plural(row.times, 'time') },
      ]}
    >
      <Columns
        valueLabel="steps"
        format={formatWhole}
        reference={goal ?? undefined}
        points={rows.map((row) => ({
          key: row.label,
          label: row.label.slice(0, 3),
          title: row.label,
          value: row.average,
          details: [{ label: 'filled in', value: plural(row.times, 'time') }],
        }))}
      />
    </ChartCard>
  )
}

function Days({ days }: { days: StepDay[] }) {
  const person = usePerson()
  const remove = useMutation({ ...deleteStepsMutation(), onSuccess: useStepsChanged() })
  return (
    <Card title="All days">
      {remove.isError && <ErrorNotice>{errorText(remove.error)}</ErrorNotice>}
      <Table
        caption="All days, newest first"
        shortened={10}
        rows={days.toReversed()}
        rowKey={(day) => day.date}
        columns={[
          { header: 'Day', cell: (day) => formatWeekday(day.date) },
          { header: 'Steps', numeric: true, cell: (day) => formatWhole(day.steps) },
          { header: 'Goal', numeric: true, wide: true, cell: (day) => (day.goal ? formatWhole(day.goal) : '–') },
          { header: 'Result', cell: verdictOf },
          ...(person
            ? []
            : [
                {
                  header: 'Remove',
                  numeric: true,
                  cell: (day: StepDay) => (
                    <button
                      type="button"
                      aria-label={`Remove ${formatDay(day.date)}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate({ path: { date: day.date } })}
                      className="rounded p-1 text-muted hover:text-ink"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  ),
                },
              ]),
        ]}
      />
    </Card>
  )
}
