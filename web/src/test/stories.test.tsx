import { composeStories } from '@storybook/react-vite'
import { render } from '@testing-library/react'
import type { ComponentType } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pretendSize } from './layout'

/** Every story once, so that they still work when someone opens Storybook. */
const files = import.meta.glob<Parameters<typeof composeStories>[0]>('../**/*.stories.tsx', { eager: true })

beforeEach(() => {
  pretendSize()
  vi.spyOn(console, 'error')
})
afterEach(() => vi.restoreAllMocks())

describe.each(Object.entries(files))('%s', (_, stories) => {
  it.each(Object.entries<ComponentType>(composeStories(stories)))('draws %s', (_, Story) => {
    const { container } = render(<Story />)
    expect(container).not.toBeEmptyDOMElement()
    container.querySelectorAll('.recharts-responsive-container').forEach((chart) => {
      expect(chart.querySelector('path, circle'), 'something in the chart').not.toBeNull()
    })
    expect(console.error).not.toHaveBeenCalled()
  })
})
