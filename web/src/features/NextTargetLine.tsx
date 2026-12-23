import type { NextTarget } from '../api/generated'
import { addsWeight, explainTarget, formatTarget } from '../lib/format'

/** What to do next time, and why. */
export function NextTargetLine({ target }: { target: NextTarget }) {
  return (
    <div className="flex flex-col rounded-xl bg-accent/12 px-4 py-3 text-sm sm:px-5">
      <p>
        <span className="text-muted">{addsWeight(target.reason) ? 'Next time, go heavier: ' : 'Next time: '}</span>
        <strong className="block text-2xl font-bold [font-stretch:112%]">{formatTarget(target)}</strong>
      </p>
      <p className="mt-0.5 text-muted">{explainTarget(target)}</p>
    </div>
  )
}
