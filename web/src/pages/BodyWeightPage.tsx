import { useMutation, useQuery } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { errorText } from '../api/errors'
import type { BodyWeightEntry, BodyWeightSeries } from '../api/generated'
import {
  deleteBodyWeightMutation,
  getBodyWeightsOptions,
  recordBodyWeightMutation,
} from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { DotsAndTrend, dotsAndTrendLegend } from '../components/charts/DotsAndTrend'
import { Legend } from '../components/charts/parts'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Field, Input } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Stat, StatRow } from '../components/ui/Stat'
import { Table } from '../components/ui/Table'
import { Improve, type Tip, useLifts } from '../features/Improve'
import { useWeightsChanged } from '../features/WeightDue'
import {
  addDays,
  formatDay,
  formatShortDay,
  formatWeekday,
  parseDay,
  type Range,
  ranges,
  toDay,
  weekStart,
  withinRange,
} from '../lib/dates'
import { formatEstimate, formatPercent, formatWeight, formatWeightChange } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'

export function BodyWeightPage({ range, onRange }: { range: Range; onRange: (range: Range) => void }) {
  const person = usePerson()
  const weights = useQuery(getBodyWeightsOptions({ query: { person } }))
  const lifts = useLifts()
  return (
    <>
      <PageHeader title="Body weight" />
      {!person && <WeighIn />}
      <QueryView query={weights} waitFor={[lifts]}>
        {(series) =>
          series.entries.length === 0 ? (
            <p className="text-muted">{person ? 'No weigh-ins yet.' : 'Your first weigh-in starts the chart.'}</p>
          ) : (
            <Weights series={series} range={range} onRange={onRange} />
          )
        }
      </QueryView>
    </>
  )
}

function WeighIn() {
  const weightsChanged = useWeightsChanged()
  const today = toDay(new Date())
  const [date, setDate] = useState(today)
  const [weight, setWeight] = useState('')
  const save = useMutation({
    ...recordBodyWeightMutation(),
    onSuccess: async () => {
      setWeight('')
      await weightsChanged()
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ path: { date }, body: { weightKg: Number(weight) } })
  }
  return (
    <Card>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Field label="Weight in kg">
          <Input
            type="number"
            inputMode="decimal"
            required
            min={20}
            max={400}
            step={0.05}
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            className="w-32"
          />
        </Field>
        <Field label="Day">
          <Input type="date" required max={today} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Button type="submit" look="primary" disabled={save.isPending} className="h-10">
          Save weight
        </Button>
        <p className="basis-full text-sm text-muted">One a day. Saving a day again replaces it.</p>
      </form>
      {save.isError && <ErrorNotice>{errorText(save.error)}</ErrorNotice>}
    </Card>
  )
}

function Weights({ series, range, onRange }: { series: BodyWeightSeries; range: Range; onRange: (range: Range) => void }) {
  const entries = withinRange(series.entries, (entry) => entry.date, range)
  const person = usePerson()
  const last = series.entries.at(-1)!
  return (
    <>
      <Card>
        <StatRow>
          <Stat label="Trend" value={formatEstimate(last.trendKg)} context="without the daily swings" />
          <Stat label="Last weigh-in" value={formatWeight(last.weightKg)} context={formatDay(last.date)} />
          <WeeklyAverage entries={series.entries} />
          <Stat
            label="Change per week"
            value={series.weeklyChangeKg == null ? '–' : formatWeightChange(series.weeklyChangeKg)}
            context={series.weeklyChangeKg == null ? 'needs three weigh-ins over a week' : 'over the last four weeks'}
          />
        </StatRow>
      </Card>
      <WeightTips series={series} />
      <Choice label="Period" options={ranges} value={range} onChange={onRange} />
      <ChartCard
        title="Body weight"
        note="Dots are weigh-ins, which swing with food and water. The line shows where you are heading."
        legend={<Legend items={dotsAndTrendLegend('Weigh-in', 'Trend')} />}
        rows={entries.toReversed()}
        rowKey={(entry) => entry.date}
        columns={[
          { header: 'Day', cell: (entry) => formatDay(entry.date) },
          { header: 'Weigh-in', numeric: true, cell: (entry) => formatWeight(entry.weightKg) },
          { header: 'Trend', numeric: true, cell: (entry) => formatEstimate(entry.trendKg) },
        ]}
      >
        <DotsAndTrend
          points={entries.map((entry) => ({
            time: parseDay(entry.date).getTime(),
            value: entry.weightKg,
            trend: entry.trendKg,
          }))}
          valueLabel="Weigh-in"
          trendLabel="Trend"
          format={formatWeight}
        />
      </ChartCard>
      {!person && <WeighIns entries={entries} />}
    </>
  )
}

/** Of the week of the last weigh-in, next to the week before. A single day swings too much to compare. */
function WeeklyAverage({ entries }: { entries: BodyWeightEntry[] }) {
  const start = weekStart(entries.at(-1)!.date)
  const weightsOf = (monday: string) => entries.filter(({ date }) => weekStart(date) === monday).map(({ weightKg }) => weightKg)
  const average = mean(weightsOf(start))
  const before = weightsOf(addDays(start, -7))
  const isNow = start === weekStart(toDay(new Date()))
  const week = isNow ? 'this week' : `week of ${formatShortDay(start)}`
  // As exact as the average itself
  const change = Math.round((average - mean(before)) * 10) / 10
  const context = before.length === 0 ? week : isNow ? `${formatWeightChange(change)} on last week` : `${week}, ${formatWeightChange(change)}`
  return <Stat label="Weekly average" value={formatEstimate(average)} context={context} />
}

const FAST_LOSS_PERCENT = -1
const FAST_GAIN_PERCENT = 0.5
const STEADY_PERCENT = 0.1

/** Whether body weight and strength go together. It can't know the goal, so it says what fits either. */
function WeightTips({ series }: { series: BodyWeightSeries }) {
  const lifts = useLifts().data
  if (!lifts) return null
  const { weeklyChangeKg: change } = series
  if (change == null) {
    const why = 'Three weigh-ins over a week are enough to see whether you eat enough to get stronger.'
    return <Improve tips={[{ key: 'weigh', title: 'Weigh in more often', why }]} />
  }
  const percent = (change / series.entries.at(-1)!.trendKg) * 100
  const climbing = lifts.filter((lift) => lift.trend === 'CLIMBING').length
  const slipping = lifts.filter((lift) => lift.trend === 'SLIPPING').length
  const strength = `${climbing} of your lifts are climbing and ${slipping} are slipping`
  const rate = `${formatWeightChange(change)} a week is ${formatPercent(percent)} of your weight`
  const tip: Omit<Tip, 'key'> =
    percent < FAST_LOSS_PERCENT
      ? { title: 'Lose weight a little slower', why: `${rate}. Under 1% a week makes it easier to keep muscle. ${strength}.` }
      : percent < -STEADY_PERCENT && slipping > climbing
        ? { title: 'Eat a little more', why: `You are losing weight and ${strength.toLowerCase()}.` }
        : percent > FAST_GAIN_PERCENT
          ? { title: 'Gain weight a little slower', why: `${rate}. Past about 0.5% more of it tends to be fat. ${strength}.` }
          : slipping > climbing
            ? { title: 'Your weight is not the problem', why: `It changes slowly, but ${strength}. Look at your exercises first.` }
            : { title: 'Keep eating like this', why: `${strength}, while your weight changes by ${formatWeightChange(change)} a week.` }
  return <Improve title="Weight and strength together" tips={[{ key: 'rate', ...tip }]} />
}

function WeighIns({ entries }: { entries: BodyWeightEntry[] }) {
  const remove = useMutation({
    ...deleteBodyWeightMutation(),
    onSuccess: useWeightsChanged(),
  })
  return (
    <Card title="Weigh-ins">
      {remove.isError && <ErrorNotice>{errorText(remove.error)}</ErrorNotice>}
      <Table
        caption="Weigh-ins, newest first"
        shortened={10}
        rows={entries.toReversed()}
        rowKey={(entry) => entry.date}
        columns={[
          { header: 'Day', cell: (entry) => formatWeekday(entry.date) },
          { header: 'Weight', numeric: true, cell: (entry) => formatWeight(entry.weightKg) },
          {
            header: 'Remove',
            numeric: true,
            cell: (entry) => (
              <button
                type="button"
                aria-label={`Remove ${formatDay(entry.date)}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate({ path: { date: entry.date } })}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            ),
          },
        ]}
      />
    </Card>
  )
}
