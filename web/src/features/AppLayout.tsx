import { Link, Outlet } from '@tanstack/react-router'
import {
  CalendarDays,
  Camera,
  ChartNoAxesColumn,
  ClipboardList,
  Dumbbell,
  Ellipsis,
  NotebookText,
  Scale,
  Upload,
  Users,
} from 'lucide-react'
import { buttonLook } from '../components/ui/Button'
import { Popover } from '../components/ui/Popover'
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
  { to: '/muscles', label: 'Muscles', icon: ChartNoAxesColumn },
  { to: '/body-weight', label: 'Weight', icon: Scale },
  { to: '/photos', label: 'Photos', icon: Camera },
  { to: '/friends', label: 'Friends', icon: Users },
] as const

type PageLink = (typeof pages | typeof morePages)[number]

const tab = 'flex flex-col items-center gap-0.5 rounded-md px-2.5 py-2 text-xs font-medium text-muted hover:text-ink aria-[current=page]:text-ink md:text-sm md:aria-[current=page]:bg-well'

function Tab({ to, label, icon: Icon, due, className = '' }: PageLink & { due?: boolean; className?: string }) {
  return (
    <Link to={to} activeOptions={{ exact: to === '/', includeSearch: false }} className={`${tab} ${className}`}>
      <Icon aria-hidden className="size-5 md:hidden" />
      <span className="relative">
        {label}
        {due && <DueDot />}
      </span>
    </Link>
  )
}

/** Something waits to be done on this page. */
const DueDot = () => (
  <>
    <span aria-hidden className="absolute -top-0.5 -right-2 size-2 rounded-full bg-gold" />
    <span className="sr-only">, new ones are due</span>
  </>
)

export function AppLayout() {
  const photosDue = usePhotosDue() !== undefined
  return (
    <div className="pb-20 md:pb-0">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold whitespace-nowrap [font-stretch:112%]">
            <img src="/plate.svg" alt="" className="size-6" />
            <span className="md:max-lg:sr-only">Gym Dashboard</span>
          </Link>
          {/* Along the bottom on a phone, where a thumb can reach it between sets */}
          <nav
            aria-label="Pages"
            className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-1 md:justify-start md:gap-0.5 md:border-0 md:pb-0"
          >
            {pages.map((page) => (
              <Tab key={page.to} {...page} />
            ))}
            {morePages.map((page) => (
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
                    <span className="relative">
                      More
                      {photosDue && <DueDot />}
                    </span>
                  </>
                }
              >
                {(close) => (
                  <ul className="min-w-44">
                    {morePages.map(({ to, label, icon: Icon }) => (
                      <li key={to}>
                        <Link to={to} onClick={close} className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-well">
                          <Icon aria-hidden className="size-5 text-muted" />
                          <span className="relative">
                            {label}
                            {photosDue && to === '/photos' && <DueDot />}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Popover>
            </span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/upload" search={{ person: undefined }} className={buttonLook('primary')}>
              <Upload aria-hidden className="size-4" />
              Upload
            </Link>
            <UserMenu />
          </div>
        </div>
      </header>
      <PersonBanner />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
