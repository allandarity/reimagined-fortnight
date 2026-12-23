import { type ReactNode, useId, useRef } from 'react'

interface Props {
  label: string
  trigger: ReactNode
  triggerClass?: string
  align?: 'left' | 'right'
  /** Where it opens, seen from the button. */
  side?: 'below' | 'above'
  children: (close: () => void) => ReactNode
}

/** Something small that opens next to its button. The browser closes it on Escape or a click elsewhere. */
export function Popover({ label, trigger, triggerClass = '', align = 'left', side = 'below', children }: Props) {
  const id = useId()
  const anchor = `--${id.replace(/\W/g, '')}`
  const popover = useRef<HTMLDivElement>(null)
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={label}
        className={triggerClass}
        style={{ anchorName: anchor } as object}
      >
        {trigger}
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        style={
          {
            positionAnchor: anchor,
            inset: 'auto',
            [side === 'below' ? 'top' : 'bottom']: `calc(anchor(${side === 'below' ? 'bottom' : 'top'}) + 0.5rem)`,
            [align]: `anchor(${align})`,
            // The other way when it would run off the screen
            positionTryFallbacks: 'flip-inline',
          } as object
        }
        className="m-0 max-w-[calc(100vw-1rem)] rounded-lg border border-line bg-card p-1.5 text-sm text-ink shadow-lg"
      >
        {children(() => popover.current?.hidePopover?.())}
      </div>
    </>
  )
}
