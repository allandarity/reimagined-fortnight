import type { ReactNode } from 'react'
import { Help } from './Help'

interface Props {
  title?: ReactNode
  /** One line of what there is to know, such as a total. */
  note?: ReactNode
  /** How to read it, behind a question mark. */
  help?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}

/** A panel. The page behind it is darker, so it needs no border. */
export function Card({ title, note, help, actions, className = '', children }: Props) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-xl bg-card p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-48">
            {title && (
              <span className="flex items-center gap-1">
                <h2 className="text-base font-semibold">{title}</h2>
                {help && <Help>{help}</Help>}
              </span>
            )}
            {note && <p className="mt-0.5 max-w-prose text-sm text-muted">{note}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}
