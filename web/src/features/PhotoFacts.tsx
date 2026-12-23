import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { MuscleGroup, MuscleHistory, Pose, ProgressPhoto, WeekTotals } from '../api/generated'
import { getMuscleHistoryOptions, listWeeksOptions } from '../api/generated/@tanstack/react-query.gen'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { type Column, Table } from '../components/ui/Table'
import { daysBetween, formatShortDay, weekStart } from '../lib/dates'
import {
  formatDecimal,
  formatEstimate,
  formatVolume,
  formatVolumeChange,
  formatWeightChange,
  formatWhole,
  muscleName,
} from '../lib/format'
import { mean } from '../lib/stats'
import { Improve, muscleTips } from './Improve'

/** As far back as the api goes. */
const WEEKS = 260

interface Fact {
  title: string
  of: (photo: ProgressPhoto, week?: WeekTotals) => number | null | undefined
  format: (value: number) => string
  /** Left out where a difference means nothing. */
  change?: (difference: number) => string
}

/** As exact as the weights it is the difference of. */
const weightChange = (difference: number) => formatWeightChange(Math.round(difference * 10) / 10)

const facts: Fact[] = [
  { title: 'Weight that day', of: (photo) => photo.weightKg, format: formatEstimate, change: weightChange },
  { title: 'Weekly mean', of: (photo) => photo.weekWeightKg, format: formatEstimate, change: weightChange },
  { title: 'Workouts', of: (_, week) => week?.workouts, format: formatWhole },
  { title: 'Sets', of: (_, week) => week?.workingSets, format: formatWhole },
  { title: 'Volume', of: (_, week) => week?.volumeKg, format: formatVolume, change: formatVolumeChange },
]

/** What someone weighed and did in the week of each photo. */
export function PhotoFacts({ photos }: { photos: ProgressPhoto[] }) {
  const weeks = useQuery(listWeeksOptions({ query: { weeks: WEEKS } })).data ?? []
  const weekOf = (photo: ProgressPhoto) => weeks.find((week) => week.start === weekStart(photo.date))
  const [before, after] = photos
  const apart = before && after ? daysBetween(before.date, after.date) : 0
  const value = (fact: Fact, photo: ProgressPhoto) => fact.of(photo, weekOf(photo))
  const columns: Column<Fact>[] = [
    { header: '', cell: (fact) => fact.title },
    ...photos.map(
      (photo): Column<Fact> => ({
        header: formatShortDay(photo.date),
        numeric: true,
        cell: (fact) => {
          const known = value(fact, photo)
          return known == null ? '–' : fact.format(known)
        },
      }),
    ),
  ]
  if (before && after) {
    columns.push({
      header: 'Change',
      numeric: true,
      cell: (fact) => {
        const [from, to] = [value(fact, before), value(fact, after)]
        return from == null || to == null || !fact.change ? '' : <strong className="font-semibold">{fact.change(to - from)}</strong>
      },
    })
  }
  return (
    <Card title={after ? `${describeTime(apart)} apart` : 'That week'} note="Workouts, sets and volume are of the week the photo is from.">
      <Table caption="What you weighed and did" rows={facts} rowKey={(fact) => fact.title} columns={columns} />
    </Card>
  )
}

function describeTime(days: number) {
  const weeks = Math.round(days / 7)
  if (days < 7) return days === 1 ? '1 day' : `${days} days`
  return weeks === 1 ? '1 week' : `${weeks} weeks`
}

/** What a photo from this side shows. Forearms and other small muscles have no target, so they are left out anyway. */
const visible: Record<Pose, MuscleGroup[]> = {
  FRONT: ['CHEST', 'SHOULDERS', 'BICEPS', 'ABS', 'QUADS'],
  SIDE: ['CHEST', 'SHOULDERS', 'TRICEPS', 'ABS', 'GLUTES', 'QUADS', 'HAMSTRINGS', 'CALVES'],
  BACK: ['SHOULDERS', 'TRICEPS', 'LATS', 'UPPER_BACK', 'GLUTES', 'HAMSTRINGS', 'CALVES'],
}

/** Its muscles with a target, or nothing before the first workout. */
function usePoseMuscles(pose: Pose): MuscleHistory | undefined {
  const history = useQuery({ ...getMuscleHistoryOptions({ query: { weeks: WEEKS } }), placeholderData: keepPreviousData }).data
  if (!history || history.weeks.length === 0) return undefined
  return { ...history, rows: history.rows.filter((row) => row.hasTarget && visible[pose].includes(row.muscle)) }
}

/** What the muscles in the photo need more of to look different the next time. */
export function PhotoTips({ pose }: { pose: Pose }) {
  const history = usePoseMuscles(pose)
  return history && <Improve tips={muscleTips(history.rows, history.setTarget)} />
}

/** Whether the muscles in the photos got enough work in the meantime to look different. */
export function SetsBetween({ pose, from, to }: { pose: Pose; from: string; to: string }) {
  const history = usePoseMuscles(pose)
  const between = history && setsBetween(history, from, to)
  if (!history || !between) return null
  const { min, max } = history.setTarget
  return (
    <Card
      title="Sets a week in between"
      note={`For the muscles you see from this side. Under ${min} a week, don't expect to see much change.`}
    >
      <UsualBars
        rows={between.map(({ muscle, sets }) => ({ key: muscle, label: muscleName(muscle), value: sets }))}
        format={formatDecimal}
        valueLabel="Between these photos"
        target={{ min, max, label: `${min}–${max} sets` }}
      />
    </Card>
  )
}

/** The mean over whole weeks, from the week of the first photo up to the week before the last. Undefined without any. */
export function setsBetween({ weeks, rows }: Pick<MuscleHistory, 'weeks' | 'rows'>, from: string, to: string) {
  const inBetween = weeks.map((week) => week >= weekStart(from) && week < weekStart(to))
  if (!inBetween.some(Boolean)) return undefined
  return rows.map(({ muscle, sets }) => ({ muscle, sets: mean(sets.filter((_, index) => inBetween[index])) }))
}
