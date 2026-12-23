const SHOWN = 12

/** Only a shape, next to the number it belongs to, which is the coloured bar. */
export function MiniBars({ values: all, current = all.length - 1 }: { values: number[]; current?: number }) {
  if (all.length < 2) return null
  // The latest, but never without the one it is about
  const from = Math.max(0, Math.min(all.length - SHOWN, current))
  const values = all.slice(from, from + SHOWN)
  const most = Math.max(1, ...values)
  return (
    <span aria-hidden className="flex h-7 min-w-0 flex-1 items-end justify-end gap-px overflow-hidden">
      {values.map((value, index) => (
        <span
          key={index}
          className={`max-w-1.5 min-w-0.5 flex-1 rounded-t-xs ${from + index === current ? 'bg-accent' : 'bg-level/60'}`}
          style={{ height: `${Math.max(4, (value / most) * 100)}%` }}
        />
      ))}
    </span>
  )
}
