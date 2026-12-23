import { CircleUserRound } from 'lucide-react'
import { useAuth } from 'react-oidc-context'
import { accountUrl, signOut } from '../auth'
import { ColourChoice } from './Colours'
import { PhotoDay } from './PhotoDay'

export function UserMenu() {
  const profile = useAuth().user?.profile
  const item = 'block w-full rounded px-3 py-2 text-left hover:bg-well'
  return (
    <>
      <button
        type="button"
        popoverTarget="user-menu"
        aria-label="Your account"
        className="self-center rounded-full p-1.5 text-side-muted outline-side-ink [anchor-name:--user-menu] hover:text-side-ink"
      >
        <CircleUserRound aria-hidden className="size-6" />
      </button>
      {/* At the top on a phone and at the bottom of the bar otherwise, so the browser finds out which way there is room */}
      <div
        id="user-menu"
        popover="auto"
        className="inset-auto m-0 min-w-60 rounded-lg border border-line bg-card p-1.5 text-sm text-ink shadow-lg [position-anchor:--user-menu] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline] top-[calc(anchor(bottom)+0.5rem)] left-[anchor(left)]"
      >
        <p className="truncate px-3 py-2 text-muted">{profile?.name ?? profile?.email}</p>
        <ColourChoice />
        <PhotoDay />
        <a href={accountUrl} className={item}>
          Password and account
        </a>
        <button type="button" onClick={signOut} className={item}>
          Sign out
        </button>
      </div>
    </>
  )
}
