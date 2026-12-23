const width = 96
const height = 28
const margin = 5

/** Only a shape, next to the numbers it belongs to. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="inline-block h-7 w-24" />
  const low = Math.min(...values)
  const spread = Math.max(...values) - low || 1
  const points = values.map((value, index) => ({
    x: margin + (index / (values.length - 1)) * (width - 2 * margin),
    y: height - margin - ((value - low) / spread) * (height - 2 * margin),
  }))
  const last = points.at(-1)!
  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="h-7 w-24 shrink-0">
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
        fill="none"
        stroke="var(--level)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r={4} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
    </svg>
  )
}
