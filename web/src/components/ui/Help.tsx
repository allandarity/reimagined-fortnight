import { CircleQuestionMark } from 'lucide-react'
import type { ReactNode } from 'react'
import { Popover } from './Popover'

/** An explanation for whoever asks. */
export function Help({ children }: { children: ReactNode }) {
  return (
    <Popover
      label="How to read this"
      triggerClass="rounded-full p-0.5 text-muted hover:text-ink"
      trigger={<CircleQuestionMark aria-hidden className="size-4" />}
    >
      {() => <p className="max-w-72 px-2 py-1.5">{children}</p>}
    </Popover>
  )
}
