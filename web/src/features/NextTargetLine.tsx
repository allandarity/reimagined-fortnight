import type { NextTarget } from '../api/generated'
import { addsWeight, explainTarget, formatTarget } from '../lib/format'

/** What to do next time, and why. */
export function NextTargetLine({ target }: { target: NextTarget }) {
  return (
    <div className="rounded-md bg-well px-3 py-2.5 text-sm">
      <p>
        <span className="text-muted">{addsWeight(target.reason) ? 'Next time, go heavier: ' : 'Next time: '}</span>
        <strong className="font-semibold">{formatTarget(target)}</strong>
      </p>
      <p className="mt-0.5 text-muted">{explainTarget(target)}</p>
    </div>
  )
}
