import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { applyColours, ColourChoice } from './Colours'

const shown = () => document.documentElement.dataset.colours

it('starts with Volt and remembers another choice', async () => {
  applyColours()
  expect(shown()).toBe('volt')

  render(<ColourChoice />)
  await userEvent.click(screen.getByRole('button', { name: 'Plates' }))
  expect(shown()).toBe('plates')
  expect(screen.getByRole('button', { name: 'Plates' })).toHaveAttribute('aria-pressed', 'true')

  // The next visit
  delete document.documentElement.dataset.colours
  applyColours()
  expect(shown()).toBe('plates')
})

it('falls back to Volt when the remembered one is gone', () => {
  localStorage.setItem('colours', 'cobalt')
  applyColours()
  expect(shown()).toBe('volt')
})
