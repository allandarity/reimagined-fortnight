import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** They share one card, so two at a time don't push the page down more than needed. Gone when there is nothing to say. */
export const Reminders = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col divide-y divide-line rounded-xl bg-card px-4 empty:hidden sm:px-5">{children}</div>
)

/** Something to do that is easy to forget, with everything to do it, or to leave it, right here. */
export function Reminder({ icon: Icon, title, note, children }: { icon: LucideIcon; title: string; note: string; children: ReactNode }) {
  return (
    <div role="status" className="flex min-h-16 flex-wrap items-center gap-3 py-3 text-sm">
      <span aria-hidden className="next-up shrink-0 rounded-lg p-2">
        <Icon className="size-5" />
      </span>
      <p className="min-w-0 flex-1 basis-52">
        <strong className="font-semibold">{title}</strong> <span className="text-muted">{note}</span>
      </p>
      {children}
    </div>
  )
}
