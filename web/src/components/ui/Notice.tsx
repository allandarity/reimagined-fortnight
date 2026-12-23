import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

export function ErrorNotice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-card p-4 text-sm">
      <CircleAlert aria-hidden className="size-5 shrink-0 text-down" />
      <p className="min-w-0 flex-1">{children}</p>
      {action}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-card p-6 sm:p-10">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="max-w-prose text-muted">{children}</div>
      {action}
    </div>
  )
}
