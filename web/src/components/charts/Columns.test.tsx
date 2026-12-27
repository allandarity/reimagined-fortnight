import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pretendSize } from '../../test/layout'
import { Columns } from './Columns'

const points = ['a', 'b', 'c'].map((key, index) => ({
  key,
  label: `Week ${index + 1}`,
  title: `The week of ${key}`,
  value: index + 1,
  details: [{ label: 'volume', value: `${index + 1},000 kg` }],
}))
const draw = (onPick?: (key: string) => void) => {
  const { container } = render(<Columns points={points} valueLabel="sets" format={String} onPick={onPick} />)
  return container.querySelector('.recharts-wrapper')!
}

beforeEach(() => pretendSize(600, 240))
afterEach(() => vi.restoreAllMocks())

it('goes to the column that was clicked, and nowhere from next to them', async () => {
  const onPick = vi.fn()
  const chart = draw(onPick)
  for (const clientX of [10, 100, 560]) {
    for (const event of [fireEvent.mouseMove, fireEvent.click]) {
      event(chart, { clientX, clientY: 100 })
      // The chart passes them on with the next frame
      await new Promise(requestAnimationFrame)
    }
  }
  expect(onPick.mock.calls).toEqual([['a'], ['c']])
})

it('says what a column stands for', async () => {
  fireEvent.mouseMove(draw(), { clientX: 320, clientY: 100 })
  expect(await screen.findByText('The week of b')).toBeVisible()
  expect(screen.getByText('2,000 kg')).toBeVisible()
})
