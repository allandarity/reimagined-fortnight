import { Dumbbell } from 'lucide-react'
import type { NextTarget } from '../api/generated'
import { addsWeight, explainTarget, formatTarget } from '../lib/format'

/** What to do next time, and why. */
export function NextTargetLine({ target }: { target: NextTarget }) {
  return (
    <div className="next-up flex min-w-0 flex-col gap-1 rounded-xl p-4 text-sm sm:px-5">
      <p className="flex items-center gap-2 text-base font-semibold [font-stretch:112%]">
        <Dumbbell aria-hidden className="size-5 text-accent" />
        {addsWeight(target.reason)
          ? 'Next time, go heavier'
          : target.reason === 'TOO_HEAVY'
            ? 'Next time, go lighter'
            : 'Next time'}
      </p>
      <strong className="text-2xl font-bold [font-stretch:112%]">{formatTarget(target)}</strong>
      <p className="text-muted">{explainTarget(target)}</p>
    </div>
  )
}
