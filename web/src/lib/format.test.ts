import { describe, expect, it } from 'vitest'
import type { LoggedSet } from '../api/generated'
import { addDays, formatWeek, isDay, monthTicks, parseDay, withinRange } from './dates'
import { formatDuration, formatSet, formatSets, formatWeight } from './format'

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
