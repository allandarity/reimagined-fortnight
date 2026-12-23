import type { ReactNode } from 'react'

/** A heading over a group of cards, so a page with many charts can be skimmed. */
export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <header>
        <h2 className="text-xl font-bold">{title}</h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </header>
      {children}
    </section>
  )
}

export const Pair = ({ children }: { children: ReactNode }) => (
  <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">{children}</div>
)
