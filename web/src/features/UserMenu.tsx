import { CircleUserRound } from 'lucide-react'
import { useAuth } from 'react-oidc-context'
import { accountUrl, signOut } from '../auth'

export function UserMenu() {
  const profile = useAuth().user?.profile
  const item = 'block w-full rounded px-3 py-2 text-left hover:bg-well'
  return (
    <>
      <button
        type="button"
        popoverTarget="user-menu"
        aria-label="Your account"
        className="rounded-full p-1.5 text-muted [anchor-name:--user-menu] hover:text-ink"
      >
        <CircleUserRound aria-hidden className="size-6" />
      </button>
      <div
        id="user-menu"
        popover="auto"
        className="inset-auto top-14 right-4 m-0 min-w-52 rounded-lg border border-line bg-card p-1.5 text-sm text-ink shadow-lg [position-anchor:--user-menu] supports-[top:anchor(bottom)]:top-[calc(anchor(bottom)+0.5rem)] supports-[top:anchor(bottom)]:right-[anchor(right)]"
      >
        <p className="truncate px-3 py-2 text-muted">{profile?.name ?? profile?.email}</p>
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
