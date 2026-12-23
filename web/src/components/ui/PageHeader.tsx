import type { ReactNode } from 'react'

interface Props {
  title: ReactNode
  note?: ReactNode
  actions?: ReactNode
  /** 2 for what was picked from a list on the page. */
  level?: 1 | 2
}

export function PageHeader({ title, note, actions, level = 1 }: Props) {
  const Heading = `h${level}` as const
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <Heading className={`${level === 1 ? 'text-2xl' : 'text-xl'} font-bold`}>{title}</Heading>
        {note && <div className="mt-0.5 text-sm text-muted">{note}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
