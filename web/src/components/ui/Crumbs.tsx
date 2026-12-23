import { ChevronRight } from 'lucide-react'
import { Children, type ReactNode } from 'react'

/** The way back up, as links, ending with where you are. */
export function Crumbs({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted [&_a]:hover:text-ink [&_a]:hover:underline">
        {Children.toArray(children).map((crumb, index) => (
          <li key={index} className="inline-flex items-center gap-1">
            {index > 0 && <ChevronRight aria-hidden className="size-3.5" />}
            {crumb}
          </li>
        ))}
      </ol>
    </nav>
  )
}
