import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'
import { useView } from '../../lib/view'

export interface Tile {
  key: string
  label: string
  value: ReactNode
  /** What to hold the value against. */
  context?: ReactNode
  /** The shape of it over time, next to the value. */
  shape?: ReactNode
  /** What the large panel shows when this is picked. */
  content: ReactNode
}

/**
 * The numbers of a page as tiles, and one large panel that shows what is behind the one you pick. The first is where a page
 * starts. Tiles that are false are left out.
 */
export function Cockpit({ label, tiles }: { label: string; tiles: (Tile | false | null | undefined)[] }) {
  const shown = tiles.filter((tile) => !!tile)
  const [view, pick] = useView()
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const current = shown.find((tile) => tile.key === view) ?? shown[0]
  if (!current) return null
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!by) return
    event.preventDefault()
    const index = (shown.indexOf(current) + by + shown.length) % shown.length
    pick(shown[index]!.key)
    event.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')[index]?.focus()
  }
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={step}
        // Six fit next to each other, and fewer share the width
        className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @lg:gap-3 @5xl:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]"
      >
        {shown.map((tile) => (
          <button
            key={tile.key}
            type="button"
            role="tab"
            id={`${id}${tile.key}`}
            aria-selected={tile === current}
            aria-controls={`${id}panel`}
            tabIndex={tile === current ? 0 : -1}
            onClick={() => {
              pick(tile.key)
              bringUp(panel.current)
            }}
            className="flex min-w-0 flex-col rounded-xl bg-card px-3.5 py-3 text-left ring-line hover:ring-1 aria-selected:picked"
          >
            <span className="text-sm text-muted">{tile.label}</span>
            <span className="flex w-full items-center justify-between gap-2">
              <span className="text-xl font-semibold whitespace-nowrap">{tile.value}</span>
              {tile.shape}
            </span>
            {tile.context && <span className="text-xs text-muted">{tile.context}</span>}
          </button>
        ))}
      </div>
      <div ref={panel} role="tabpanel" id={`${id}panel`} aria-labelledby={`${id}${current.key}`} className="flex min-w-0 flex-col gap-4">
        {current.content}
      </div>
    </div>
  )
}

/** On a phone the tiles push the panel down, and picking one would seem to do nothing. */
function bringUp(panel: HTMLElement | null) {
  const top = panel?.getBoundingClientRect().top ?? 0
  if (top > innerHeight * 0.6) scrollBy({ top: top - innerHeight * 0.4, behavior: 'smooth' })
}

/**
 * The large panel, with what to do about it beside it. On a phone that comes first. Without anything to do, the panel gets all the
 * room.
 */
export const WithRail = ({ rail, children }: { rail: ReactNode; children: ReactNode }) => (
  <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] xl:has-[>aside:empty]:grid-cols-1">
    <aside className="flex min-w-0 flex-col gap-4 empty:hidden xl:order-last">{rail}</aside>
    <div className="flex min-w-0 flex-col gap-4">{children}</div>
  </div>
)

interface BrowseProps {
  /** Said by screen readers. */
  label: string
  list: ReactNode
  children: ReactNode
}

/** A list and what you picked from it. Both scroll by themselves, so the list stays where you left it. */
export const Browse = ({ label, list, children }: BrowseProps) => (
  <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
    <nav
      aria-label={label}
      className="relative min-w-0 rounded-xl bg-card p-2 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
    >
      {list}
    </nav>
    <div className="flex min-w-0 flex-col gap-4">{children}</div>
  </div>
)
