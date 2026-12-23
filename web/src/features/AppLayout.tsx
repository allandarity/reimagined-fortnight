import { Link, Outlet } from '@tanstack/react-router'
import {
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardList,
  Dumbbell,
  Ellipsis,
  NotebookText,
  Scale,
  Upload,
  Users,
} from 'lucide-react'
import { useLayoutEffect } from 'react'
import { Popover } from '../components/ui/Popover'
import { PersonBanner } from './PersonBanner'
import { UserMenu } from './UserMenu'
import { useVersion } from './Versions'

// From the whole week down to one exercise, then what cuts across them
const pages = [
  { to: '/', label: 'Week', icon: CalendarDays },
  { to: '/workouts', label: 'Workouts', icon: NotebookText },
  { to: '/exercises', label: 'Exercises', icon: Dumbbell },
  { to: '/routines', label: 'Routines', icon: ClipboardList },
] as const
/** Behind "More" on a phone. */
const morePages = [
  { to: '/muscles', label: 'Muscles', icon: ChartNoAxesColumn },
  { to: '/body-weight', label: 'Weight', icon: Scale },
  { to: '/friends', label: 'Friends', icon: Users },
] as const

type PageLink = (typeof pages | typeof morePages)[number]

const tab =
  'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-2 text-xs font-medium text-muted hover:text-ink aria-[current=page]:text-ink md:text-side-muted md:hover:text-side-ink md:aria-[current=page]:bg-side-well md:aria-[current=page]:text-side-ink lg:flex-row lg:gap-3 lg:px-3 lg:text-sm'

function Tab({ to, label, icon: Icon, className = '' }: PageLink & { className?: string }) {
  return (
    <Link to={to} activeOptions={{ exact: to === '/', includeSearch: false }} className={`${tab} ${className}`}>
      <Icon aria-hidden className="size-5" />
      {label}
    </Link>
  )
}

const colours = [
  { value: 'blue', label: 'Blue' },
  { value: 'daylight', label: 'Daylight' },
  { value: 'pine', label: 'Pine' },
  { value: 'plum', label: 'Plum' },
] as const

export function AppLayout() {
  const [scheme, colourSwitch] = useVersion('colours', colours)
  // On the root, as menus and dialogs are drawn outside of the app
  useLayoutEffect(() => {
    document.documentElement.dataset.colours = scheme
  }, [scheme])
  return (
    <div className="max-md:pb-20 md:grid md:min-h-dvh md:grid-cols-[5.5rem_minmax(0,1fr)] lg:grid-cols-[13rem_minmax(0,1fr)]">
      <header className="flex items-center gap-4 bg-side px-4 text-side-ink max-md:h-14 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:gap-6 md:overflow-y-auto md:p-3">
        <Link to="/" className="flex items-center gap-2 font-bold whitespace-nowrap [font-stretch:112%] md:justify-center md:px-2 md:pt-2 lg:justify-start">
          <img src="/plate.svg" alt="" className="size-6" />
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
          {morePages.map((page) => (
            <Tab key={page.to} {...page} className="max-md:hidden" />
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
                  {morePages.map(({ to, label, icon: Icon }) => (
                    <li key={to}>
                      <Link to={to} onClick={close} className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-well">
                        <Icon aria-hidden className="size-5 text-muted" />
                        {label}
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
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-side-well px-3 py-2 text-sm font-semibold hover:bg-action hover:text-white"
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
          {colourSwitch}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
