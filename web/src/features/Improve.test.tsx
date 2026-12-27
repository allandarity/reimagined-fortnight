import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import type { LiftStatus, MuscleHistoryRow, TargetReason, Trend, WeekPlan } from '../api/generated'
import { lifts, muscleHistory, press, stuckPress, weekPlan } from '../test/fixtures'
import { renderPage } from '../test/render'
import { Improve, liftTips, muscleTips, type Tip } from './Improve'

const target = { min: 10, max: 20 }
const [shoulders] = muscleHistory.rows as [MuscleHistoryRow]
const tip = (key: string): Tip => ({ key, title: `Tip ${key}`, why: 'Because.' })

async function show(tips: Tip[]) {
  renderPage(<Improve tips={tips} />)
  return within(await screen.findByRole('list', { name: 'What to improve' })).getAllByRole('listitem')
}

it('shows a few tips and the rest when you ask', async () => {
  expect(await show(['1', '2', '3', '4', '5', '6'].map(tip))).toHaveLength(4)
  await userEvent.click(screen.getByRole('button', { name: 'Show all 6' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(6)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('does not hide a single tip behind a button', async () => {
  expect(await show(['1', '2', '3', '4', '5'].map(tip))).toHaveLength(5)
})

it('names the lift, what to do and why, without having to open anything', async () => {
  const [first] = await show(liftTips([stuckPress]))
  expect(first).toHaveTextContent('Overhead Press (Barbell)52.5 kg × 7Your best set at 50 kg went 8, 8, 7, 8 reps.')
  expect(screen.getByRole('link', { name: press.name })).toBeVisible()
})

it('starts with the lifts that need it, and leaves out those that only need a rep more', () => {
  const lift = (id: string, trend: Trend, reason: TargetReason): LiftStatus => ({
    ...lifts[0]!,
    exercise: { ...press, id },
    trend,
    nextTarget: { ...lifts[0]!.nextTarget!, reason },
  })
  expect(
    liftTips([
      lift('new', 'NEW', 'TOP_OF_RANGE'),
      lift('climbing', 'CLIMBING', 'FELT_EASY'),
      lift('one more rep', 'SLIPPING', 'BUILD_REPS'),
      lift('no more weight', 'HOLDING', 'END_OF_STACK'),
      lift('rep left', 'SLIPPING', 'REP_LEFT'),
      lift('holding', 'HOLDING', 'TOP_OF_RANGE'),
      lift('stuck', 'SLIPPING', 'STUCK'),
      { ...lifts[0]!, nextTarget: undefined },
    ]).map(({ key }) => key),
  ).toEqual(['stuck', 'rep left', 'holding', 'climbing', 'new'])
})

it('says in which routine to do more sets of what', async () => {
  const [first] = await show(muscleTips([shoulders], target, weekPlan))
  expect(first).toHaveTextContent(
    'Shoulders+1 set a week6 sets a week, and muscles grow better from 10. Do 4 sets of Overhead Press (Barbell) in Lower B instead of 3.',
  )
})

it('counts a routine that comes back in the week twice, but names it once', async () => {
  const [workout] = weekPlan.workouts
  const twice: WeekPlan = { ...weekPlan, workouts: [workout!, { ...workout!, date: '2026-12-25' }] }
  const [first] = await show(muscleTips([shoulders], target, twice))
  expect(first).toHaveTextContent('Shoulders+2 sets a week')
  expect(screen.getAllByRole('link', { name: press.name })).toHaveLength(1)
})

it('says to do the whole plan when that is enough', async () => {
  const plan: WeekPlan = { ...weekPlan, workouts: [], muscles: [{ muscle: 'SHOULDERS', hasTarget: true, sets: 12, usualSets: 12 }] }
  const [first] = await show(muscleTips([shoulders], target, plan))
  expect(first).toHaveTextContent('ShouldersDo all 12 sets6 sets a week, and muscles grow better from 10. Your routines have 12.')
})

it('names an exercise to do more of without a plan', async () => {
  const [first] = await show(muscleTips([shoulders], target))
  expect(first).toHaveTextContent('Shoulders+1 set a week6 sets a week, and muscles grow better from 10. Add one to Overhead Press (Barbell).')
})

it('remembers what you did for a muscle that gets nothing now', async () => {
  const none = { ...shoulders, recentSets: 0, exercises: [] }
  const [before, never] = await show(
    muscleTips([{ ...none, lastExercise: press, lastTrained: '2026-05-13' }, { ...none, muscle: 'ABS' }], target, weekPlan),
  )
  expect(before).toHaveTextContent('ShouldersAdd an exerciseNo sets in the last four weeks. The last ones were Overhead Press (Barbell), on 13 May 2026.')
  expect(never).toHaveTextContent('AbsAdd an exerciseNo sets in the last four weeks.')
})

it('asks for an exercise when a muscle only ever assists', async () => {
  const [assisting] = await show(muscleTips([{ ...shoulders, exercises: [{ ...shoulders.exercises[0]!, exercise: { ...press, primaryMuscle: 'CHEST' } }] }], target))
  expect(assisting).toHaveTextContent('ShouldersAdd an exercise6 sets a week, all from exercises for other muscles. They grow better from 10.')
})

it('says when more sets hardly help', async () => {
  const [plenty] = await show(muscleTips([{ ...shoulders, recentSets: 23 }], target))
  expect(plenty).toHaveTextContent('ShouldersFewer sets23 sets a week. Past 20 each extra set adds little, so spend some elsewhere.')
})

it('lets half a set too few pass', () => {
  expect(muscleTips([{ ...shoulders, recentSets: 9.5 }], target)).toEqual([])
  expect(muscleTips([{ ...shoulders, recentSets: 9 }], target)).toHaveLength(1)
})

it('starts with the muscles that next week does something about', () => {
  const row = (muscle: MuscleHistoryRow['muscle'], recentSets: number): MuscleHistoryRow => ({ ...shoulders, muscle, recentSets })
  const tips = muscleTips([row('ABS', 0), row('CHEST', 21), row('CALVES', 4), row('SHOULDERS', 8)], target, weekPlan)
  expect(tips.map(({ key }) => key)).toEqual(['SHOULDERS', 'ABS', 'CALVES', 'CHEST'])
})
