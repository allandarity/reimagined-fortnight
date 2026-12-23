import type { ReactNode } from 'react'

interface Props {
  title?: ReactNode
  /** One line on what the card shows or how to read it. */
  note?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, note, actions, className = '', children }: Props) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-lg border border-line bg-card p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {note && <p className="mt-0.5 max-w-prose text-sm text-muted">{note}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}
