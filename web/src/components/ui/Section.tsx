import type { ReactNode } from 'react'

/** Two cards next to each other when there is room for both, which beside a list or a rail is not a matter of the window. */
export const Pair = ({ children }: { children: ReactNode }) => (
  <div className="@container min-w-0">
    <div className="grid grid-cols-1 items-start gap-4 @3xl:grid-cols-2">{children}</div>
  </div>
)
