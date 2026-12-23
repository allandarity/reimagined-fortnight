import type { ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
  /** What to hold the value against. */
  context?: ReactNode
}

export function Stat({ label, value, context }: Props) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
      {context && <dd className="text-sm text-muted">{context}</dd>}
    </div>
  )
}

export function StatRow({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">{children}</dl>
}
