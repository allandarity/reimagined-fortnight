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

export const formatTarget = (target: Pick<NextTarget, 'weightKg' | 'reps'>) => `${formatWeight(target.weightKg)}\u00a0×\u00a0${target.reps.join(',\u00a0')}`

const hints: Partial<Record<TargetReason, string>> = {
  TOP_OF_RANGE: 'more weight',
  FELT_EASY: 'more weight',
  STUCK: 'more weight',
  TOO_HEAVY: 'less weight',
  REP_LEFT: 'a rep left',
}
/** What there is to a target besides the usual rep more, if anything. */
export const targetHint = (reason: TargetReason) => hints[reason]
export const addsWeight = (reason: TargetReason) => hints[reason] === 'more weight'

export function explainTarget(target: NextTarget) {
  const rule = explainReason(target)
  return target.skippedLightDay
    ? `Your last session was a light one, so this builds on ${formatShortDay(target.basedOn)}. ${rule}`
    : rule
}

const STUCK_SHOWN = 5

/** The same for where a light day is already mentioned. */
export function explainReason({ reason, weightKg, reps, lastSets, repsSoFar, repRange: { min, max } }: NextTarget) {
  const last = lastSets.map((set) => set.reps ?? 0)
  const best = Math.max(...last)
  const weight = formatWeight(lastSets[0]?.weightKg ?? weightKg)
  // Fewer reps look like a step back when nobody says that they are not
  const worth = `${Math.max(...reps)} reps at ${formatWeight(weightKg)} are worth about the same.`
  switch (reason) {
    case 'TOP_OF_RANGE':
      return `You got ${best} reps at ${weight}, and ${max} is the top of your range. ${worth}`
    case 'FELT_EASY':
      return `You had three or more reps left at ${weight}. ${worth}`
    case 'STUCK':
      return `Your best set at ${weight} went ${repsSoFar.slice(-STUCK_SHOWN).join(', ')} reps. When the reps stop going up, try the weight. ${worth}`
    case 'TOO_HEAVY':
      return `You got ${best} reps at ${weight}, and your range starts at ${min}. Build up from a weight that gets you there.`
    case 'END_OF_STACK':
      return `You did ${repsSoFar.length} sessions at ${weight} and never more. If the machine has no more, go on adding reps: as long as the sets stay hard, that builds as much muscle.`
    case 'REP_LEFT': {
      const later = last.findIndex((count, index) => index > 0 && count >= last[0]!)
      return last[later]! > last[0]!
        ? `Set ${later + 1} got more reps than set 1, so set 1 had some left.`
        : `Set ${later + 1} got as many reps as set 1, so set 1 had one left.`
    }
    case 'BUILD_REPS':
      return `${whichSet(last, reps)}. ${
        best >= max
          ? `The next weight is a big step, so go past ${max} reps first.`
          : `More weight once ${last.length === 1 ? 'you get' : 'a set gets'} ${max}.`
      }`
  }
}

function whichSet(last: number[], reps: number[]) {
  const raised = reps.findIndex((count, index) => count > last[index]!)
  if (last.length === 1) return 'One rep more'
  if (raised > 0) return `One rep more on set ${raised + 1}, which fell furthest behind`
  const better = last.findIndex((count) => count > last[0]!)
  return better > 0 ? `Set ${better + 1} got more reps than set 1, so set 1 can do as many` : 'One rep more on set 1'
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
