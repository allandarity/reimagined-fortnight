import { describe, expect, it } from 'vitest'
import type { LoggedSet, NextTarget } from '../api/generated'
import { addDays, formatWeek, isDay, monthTicks, parseDay, withinRange } from './dates'
import { explainTarget, formatDuration, formatSet, formatSets, formatWeight } from './format'

const set = (weightKg: number | null, reps: number | null, rest: Partial<LoggedSet> = {}): LoggedSet => ({
  type: 'NORMAL',
  weightKg,
  reps,
  ...rest,
})

/** Lines may not break inside a set, which doesn't matter here. */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')

describe('sets', () => {
  it('keeps quarter kilos and drops empty decimals', () => {
    expect(plain(formatWeight(61.25))).toBe('61.25 kg')
    expect(plain(formatWeight(60))).toBe('60 kg')
  })

  it('groups sets at the same weight', () => {
    expect(plain(formatSets([set(60, 10), set(60, 9), set(50, 12)]))).toBe('60 kg × 10, 9 · 50 kg × 12')
  })

  it('describes exercises without weight', () => {
    expect(plain(formatSet(set(null, 12)))).toBe('12 reps')
    expect(plain(formatSet(set(null, null, { distanceKm: 2.5, durationSeconds: 905 })))).toBe('2.5 km · 15:05')
  })
})

describe('why this target', () => {
  const target = (reason: NextTarget['reason'], last: number[], weightKg: number, reps: number[], rest: Partial<NextTarget> = {}) =>
    plain(
      explainTarget({
        reason,
        weightKg,
        reps,
        repRange: { min: 8, max: 12 },
        customRange: false,
        basedOn: '2026-12-16',
        skippedLightDay: false,
        lastSets: last.map((each) => set(60, each)),
        repsSoFar: [Math.max(...last)],
        ...rest,
      }),
    )

  it('says what more weight is worth, as fewer reps look like a step back', () => {
    expect(target('TOP_OF_RANGE', [12, 9], 62.5, [11, 8])).toBe(
      'You got 12 reps at 60 kg, and 12 is the top of your range. 11 reps at 62.5 kg are worth about the same.',
    )
    expect(target('FELT_EASY', [10, 10], 62.5, [9, 9])).toBe(
      'You had three or more reps left at 60 kg. 9 reps at 62.5 kg are worth about the same.',
    )
    expect(target('STUCK', [9], 62.5, [8], { repsSoFar: [8, 9, 9, 8, 9, 9] })).toBe(
      'Your best set at 60 kg went 9, 9, 8, 9, 9 reps. When the reps stop going up, try the weight. 8 reps at 62.5 kg are worth about the same.',
    )
  })

  it('says which set the extra rep is for', () => {
    expect(target('BUILD_REPS', [10], 60, [11])).toBe('One rep more. More weight once you get 12.')
    expect(target('BUILD_REPS', [10, 9], 60, [11, 9])).toBe('One rep more on set 1. More weight once a set gets 12.')
    expect(target('BUILD_REPS', [10, 7], 60, [10, 8])).toBe(
      'One rep more on set 2, which fell furthest behind. More weight once a set gets 12.',
    )
  })

  it('holds the first set against the ones after it', () => {
    expect(target('REP_LEFT', [10, 10], 60, [11, 10])).toBe('Set 2 got as many reps as set 1, so set 1 had one left.')
    expect(target('REP_LEFT', [10, 9, 10], 60, [11, 9, 10])).toBe('Set 3 got as many reps as set 1, so set 1 had one left.')
    expect(target('REP_LEFT', [8, 10], 60, [10, 10])).toBe('Set 2 got more reps than set 1, so set 1 had some left.')
    expect(target('BUILD_REPS', [8, 10], 60, [10, 10])).toBe(
      'Set 2 got more reps than set 1, so set 1 can do as many. More weight once a set gets 12.',
    )
  })

  it('explains why it stays at a weight that looks done', () => {
    expect(target('BUILD_REPS', [13], 60, [14])).toBe(
      'One rep more. The next weight is a big step, so go past 12 reps first.',
    )
    expect(target('END_OF_STACK', [14], 60, [15], { repsSoFar: Array.from({ length: 11 }, () => 14) })).toBe(
      'You did 11 sessions at 60 kg and never more. If the machine has no more, go on adding reps: as long as the sets stay hard, that builds as much muscle.',
    )
  })

  it('goes lighter when the range is out of reach', () => {
    expect(target('TOO_HEAVY', [5, 4], 52.5, [9, 8])).toBe(
      'You got 5 reps at 60 kg, and your range starts at 8. Build up from a weight that gets you there.',
    )
  })

  it('says so when it leaves out a light day', () => {
    expect(target('BUILD_REPS', [10], 60, [11], { skippedLightDay: true })).toBe(
      'Your last session was a light one, so this builds on 16 Dec. One rep more. More weight once you get 12.',
    )
  })
})

describe('days', () => {
  it('reads a day as that day in every time zone', () => {
    expect(parseDay('2026-12-21').getDate()).toBe(21)
  })

  it('crosses months and years', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
    expect(formatWeek('2026-12-14', '2026-12-20')).toBe('14–20 Dec 2026')
    expect(formatWeek('2026-12-28', '2027-01-03')).toBe('28 Dec–3 Jan 2027')
  })

  it('only accepts days that exist', () => {
    expect(isDay('2026-02-30')).toBe(false)
    expect(isDay('2026-02-28')).toBe(true)
  })

  it('counts a range back from the last entry', () => {
    const days = ['2026-01-01', '2026-06-01', '2026-08-15']
    expect(withinRange(days, (day) => day, '3m')).toEqual(['2026-06-01', '2026-08-15'])
    expect(withinRange(days, (day) => day, 'all')).toHaveLength(3)
  })

  it('never puts more months on an axis than fit', () => {
    const ticks = monthTicks(parseDay('2025-01-15').getTime(), parseDay('2026-12-15').getTime())
    expect(ticks.length).toBeLessThanOrEqual(7)
  })
})

it('writes durations the way people say them', () => {
  expect(formatDuration(45)).toBe('45 min')
  expect(formatDuration(240)).toBe('4 h')
  expect(formatDuration(83)).toBe('1 h 23 min')
})
