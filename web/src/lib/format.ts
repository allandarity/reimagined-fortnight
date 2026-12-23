import type {
  LoggedSet,
  MuscleGroup,
  NextTarget,
  PersonalRecord,
  TargetReason,
} from '../api/generated'
import { formatShortDay } from './dates'

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })
const twoDecimals = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const signedWhole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const signedKg = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })

export const formatWhole = (value: number) => whole.format(value)
export const plural = (count: number, word: string) => `${formatWhole(count)} ${word}${count === 1 ? '' : 's'}`
export const formatDecimal = (value: number) => oneDecimal.format(value)
export const formatCompact = (value: number) => compact.format(value)
export const formatPercent = (value: number) => `${percent.format(value)}%`

// Narrow tables on a phone may break lines between sets, but not inside one, hence the non-breaking spaces (\u00a0)

/** A weight on the bar, where quarter kilos matter. */
export const formatWeight = (kg: number) => `${twoDecimals.format(kg)}\u00a0kg`
/** An estimate, where they don't. */
export const formatEstimate = (kg: number) => `${oneDecimal.format(kg)} kg`
export const formatVolume = (kg: number) => `${whole.format(kg)} kg`
export const formatVolumeChange = (kg: number) => `${signedWhole.format(kg)} kg`
export const formatSetChange = (sets: number) => signedWhole.format(sets)
export const formatWeightChange = (kg: number) => `${signedKg.format(kg)} kg`

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function formatSet(set: LoggedSet) {
  const parts: string[] = []
  if (set.weightKg != null && set.reps != null) parts.push(`${formatWeight(set.weightKg)}\u00a0×\u00a0${set.reps}`)
  else if (set.reps != null) parts.push(`${set.reps} reps`)
  if (set.distanceKm != null) parts.push(`${twoDecimals.format(set.distanceKm)} km`)
  if (set.durationSeconds != null) {
    const minutes = Math.floor(set.durationSeconds / 60)
    parts.push(`${minutes}:${String(set.durationSeconds % 60).padStart(2, '0')}`)
  }
  return parts.join(' · ') || '–'
}

/** Sets at the same weight together: "60 kg × 10, 9, 8". */
export function formatSets(sets: LoggedSet[]) {
  const groups: { weight: number; reps: number[] }[] = []
  for (const set of sets) {
    if (set.weightKg == null || set.reps == null) return sets.map(formatSet).join(', ')
    const last = groups.at(-1)
    if (last?.weight === set.weightKg) last.reps.push(set.reps)
    else groups.push({ weight: set.weightKg, reps: [set.reps] })
  }
  return groups.map((group) => `${formatWeight(group.weight)}\u00a0×\u00a0${group.reps.join(',\u00a0')}`).join(' · ')
}

/** What the numbers say about a set logged at RPE 10, if anything. */
export function doubtAbout({ spareReps, expectedReps }: LoggedSet) {
  if (spareReps) return `more like ${10 - Math.min(spareReps, 5)}`
  return expectedReps ? `${expectedReps} reps looked possible` : null
}

export const formatTarget = (target: NextTarget) => `${formatWeight(target.weightKg)}\u00a0×\u00a0${target.reps.join(',\u00a0')}`

export const addsWeight = (reason: TargetReason) => reason === 'TOP_OF_RANGE' || reason === 'FELT_EASY'

export function explainTarget(target: NextTarget) {
  const rule = explainReason(target)
  return target.skippedLightDay
    ? `Your last session was a light one, so this builds on ${formatShortDay(target.basedOn)}. ${rule}`
    : rule
}

function explainReason({ reason, repRange: { min, max } }: NextTarget) {
  switch (reason) {
    case 'TOP_OF_RANGE':
      return `Every set reached ${max} reps, so add weight. These reps match your last estimated 1RM.`
    case 'FELT_EASY':
      return 'Last time left three or more reps in the tank, so add weight. These reps match your last estimated 1RM.'
    case 'BUILD_REPS':
      return `Same weight, one more rep. Add weight once every set reaches ${max}.`
    case 'TOO_HEAVY':
      return `Well below your range of ${min}–${max}. Stay here until you reach ${min}.`
  }
}

export function describeRecord(record: PersonalRecord) {
  const before = record.previousValue
  switch (record.kind) {
    case 'HEAVIEST_WEIGHT':
      return { title: 'Heaviest weight', detail: before == null ? '' : `was ${formatWeight(before)}` }
    case 'BEST_E1RM':
      return {
        title: `Best estimated 1RM: ${formatEstimate(record.value)}`,
        detail: before == null ? '' : `was ${formatEstimate(before)}`,
      }
    case 'MOST_REPS':
      return { title: `Most reps at ${formatWeight(record.weightKg)}`, detail: before == null ? '' : `was ${before}` }
  }
}

const muscleNames: Record<MuscleGroup, string> = {
  CHEST: 'Chest',
  SHOULDERS: 'Shoulders',
  TRICEPS: 'Triceps',
  LATS: 'Lats',
  UPPER_BACK: 'Upper back',
  BICEPS: 'Biceps',
  FOREARMS: 'Forearms',
  ABS: 'Abs',
  LOWER_BACK: 'Lower back',
  GLUTES: 'Glutes',
  QUADS: 'Quads',
  HAMSTRINGS: 'Hamstrings',
  ADDUCTORS: 'Adductors',
  ABDUCTORS: 'Abductors',
  CALVES: 'Calves',
  CARDIO: 'Cardio',
  OTHER: 'Other',
}
export const muscles = Object.keys(muscleNames) as MuscleGroup[]
export const muscleName = (muscle: MuscleGroup) => muscleNames[muscle]
