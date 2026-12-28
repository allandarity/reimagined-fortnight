import { Link, Outlet, useLocation } from '@tanstack/react-router'
import {
  CalendarDays,
  Camera,
  ChartNoAxesColumn,
  ClipboardList,
  Dumbbell,
  Ellipsis,
  NotebookText,
  Scale,
  Target,
  Upload,
  Users,
} from 'lucide-react'
import { useLayoutEffect } from 'react'
import { Popover } from '../components/ui/Popover'
import { useGoalVersion } from './GoalVersions'
import { Logo } from './Logo'
import { PersonBanner } from './PersonBanner'
import { usePhotosDue } from './PhotosDue'
import { UserMenu } from './UserMenu'

// From the whole week down to one exercise, then what cuts across them
const pages = [
  { to: '/', label: 'Week', icon: CalendarDays },
  { to: '/workouts', label: 'Workouts', icon: NotebookText },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell },
  { to: '/routines', label: 'Routines', icon: ClipboardList },
] as const
/** Behind "More" on a phone. */
const morePages = [
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/muscles', label: 'Muscles', icon: ChartNoAxesColumn },
  { to: '/body-weight', label: 'Weight', icon: Scale },
  { to: '/photos', label: 'Photos', icon: Camera },
  { to: '/friends', label: 'Friends', icon: Users },
] as const

type PageLink = (typeof pages | typeof morePages)[number]

const tab =
  'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-2 text-xs font-medium text-muted md:outline-side-ink hover:text-ink aria-[current=page]:text-ink md:text-side-muted md:hover:text-side-ink md:aria-[current=page]:bg-on md:aria-[current=page]:text-on-ink lg:flex-row lg:gap-3 lg:px-3 lg:text-sm'

/** In words, as nobody knows what a dot in a menu means. */
const DUE = 'Time for new ones'

function Tab({ to, label, icon: Icon, due, className = '' }: PageLink & { due?: boolean; className?: string }) {
  return (
    <Link to={to} activeOptions={{ exact: to === '/', includeSearch: false }} className={`group ${tab} ${className}`}>
      <Icon aria-hidden className={`size-5 ${due ? 'lg:self-start' : ''}`} />
      <span className="flex flex-col items-center gap-1 lg:items-start">
        {label}{' '}
        {due && (
          <strong className="rounded bg-on px-1.5 py-0.5 text-center max-lg:-mx-2.5 max-lg:px-1 text-[0.65rem] leading-tight font-semibold text-on-ink group-aria-[current=page]:p-0 lg:text-xs lg:whitespace-nowrap">
            {DUE}
          </strong>
        )}
      </span>
    </Link>
  )
}

export function AppLayout() {
  const photosDue = usePhotosDue() !== undefined
  const page = useLocation().pathname.split('/')[1]
  const [version, versions] = useGoalVersion()
  // Without a page of their own, goals are on these
  const more = morePages.filter(({ to }) => to !== '/goals' || version !== 'charts')
  const hasGoals = ['', 'goals', 'exercises', 'body-weight'].includes(page ?? '')
  // Plates has a colour for every page. On the root, as menus and dialogs are drawn outside of the app
  useLayoutEffect(() => {
    document.documentElement.dataset.page = page
  }, [page])
  return (
    <div className="max-md:pb-20 md:grid md:min-h-dvh md:grid-cols-[5.5rem_minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)]">
      <header className="flex items-center gap-4 bg-side transition-colors duration-250 px-4 text-side-ink max-md:h-14 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:gap-6 md:overflow-y-auto md:p-3">
        <Link to="/" className="flex items-center outline-side-ink gap-2 font-bold whitespace-nowrap [font-stretch:112%] md:justify-center md:px-2 md:pt-2 lg:justify-start">
          <Logo className="size-6 text-side-ink [--ring:var(--side)]" />
          <span className="md:max-lg:sr-only">Gym Dashboard</span>
        </Link>
        {/* Along the bottom on a phone, where a thumb can reach it between sets */}
        <nav
          aria-label="Pages"
          className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:justify-start md:gap-1 md:border-0 md:bg-transparent md:pb-0"
        >
          {pages.map((page) => (
            <Tab key={page.to} {...page} />
          ))}
          {more.map((page) => (
            <Tab key={page.to} {...page} due={photosDue && page.to === '/photos'} className="max-md:hidden" />
          ))}
          <span className="md:hidden">
            <Popover
              label="More pages"
              side="above"
              align="right"
              triggerClass={tab}
              trigger={
                <>
                  <Ellipsis aria-hidden className="size-5" />
                  More
                </>
              }
            >
              {(close) => (
                <ul className="min-w-44">
                  {more.map(({ to, label, icon: Icon }) => (
                    <li key={to}>
                      <Link to={to} onClick={close} className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-well">
                        <Icon aria-hidden className="size-5 text-muted" />
                        <span className="flex flex-col">
                          {label}{' '}
                          {photosDue && to === '/photos' && <strong className="text-xs font-semibold">{DUE}</strong>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Popover>
          </span>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:mt-auto md:ml-0 md:flex-col md:items-stretch lg:flex-row lg:items-center">
          <Link
            to="/upload"
            search={{ person: undefined }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-side-well outline-side-ink px-3 py-2 text-sm font-semibold hover:bg-on hover:text-on-ink"
          >
            <Upload aria-hidden className="size-4" />
            <span className="md:max-lg:sr-only">Upload</span>
          </Link>
          <UserMenu />
        </div>
      </header>
      <div className="min-w-0">
        <PersonBanner />
        <main className="mx-auto flex max-w-[90rem] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5">
          {hasGoals && versions}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
