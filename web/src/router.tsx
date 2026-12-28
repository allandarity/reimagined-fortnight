import { createRootRoute, createRoute, createRouter, retainSearchParams, type RouterHistory } from '@tanstack/react-router'
import { Button } from './components/ui/Button'
import { ErrorNotice } from './components/ui/Notice'
import { AppLayout } from './features/AppLayout'
import { isDay, isRange, isWeekCount, type Range, type WeekCount } from './lib/dates'
import { BodyWeightPage } from './pages/BodyWeightPage'
import { ComparePage } from './pages/ComparePage'
import { ExercisePage } from './pages/ExercisePage'
import { ExercisesPage, isLiftDisplay, isLiftView, isMuscle, type LiftFilters } from './pages/ExercisesPage'
import { FriendsPage } from './pages/FriendsPage'
import { GoalsPage } from './pages/GoalsPage'
import { InvitePage } from './pages/InvitePage'
import { MusclesPage } from './pages/MusclesPage'
import { NewRoutinePage } from './pages/NewRoutinePage'
import { isPhotoView, isPose, type PhotoFilters, PhotosPage } from './pages/PhotosPage'
import { RoutinePage } from './pages/RoutinePage'
import { RoutinesPage } from './pages/RoutinesPage'
import { StepsPage } from './pages/StepsPage'
import { UploadPage } from './pages/UploadPage'
import { WeekPage } from './pages/WeekPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

// Filters live in the address, so they survive a refresh, the back button and sharing. Pages get them as props.
type Search = Record<string, unknown>

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\da-f-]{36}$/i.test(value)

const rootRoute = createRootRoute({
  // A friend whose training is on screen stays there until you go back to your own
  validateSearch: (search: Search): { person?: string; view?: string } => ({
    ...(isId(search.person) && { person: search.person }),
    // What the large panel shows. A page that doesn't have it shows its first.
    ...(typeof search.view === 'string' && { view: search.view }),
  }),
  search: { middlewares: [retainSearchParams(['person'])] },
  component: AppLayout,
  notFoundComponent: () => <p className="text-muted">There is no page at this address.</p>,
})

const weekRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Search): { week?: string } => (isDay(search.week) ? { week: search.week } : {}),
  component: function Week() {
    const navigate = weekRoute.useNavigate()
    return <WeekPage week={weekRoute.useSearch().week} onWeek={(week) => navigate({ search: (before) => ({ ...before, week }) })} />
  },
})

const exercisesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/exercises',
  validateSearch: (search: Search): LiftFilters => ({
    ...(isLiftView(search.show) && { show: search.show }),
    ...(isLiftDisplay(search.as) && { as: search.as }),
    ...(isMuscle(search.muscle) && { muscle: search.muscle }),
    ...(isId(search.lift) && { lift: search.lift }),
    ...(isRange(search.range) && { range: search.range }),
  }),
  component: function Exercises() {
    const navigate = exercisesRoute.useNavigate()
    return (
      <ExercisesPage
        filters={exercisesRoute.useSearch()}
        onFilters={(search) => navigate({ search, replace: true, resetScroll: false })}
      />
    )
  },
})

const exerciseRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/exercises/$id',
  validateSearch: (search: Search): { range?: Range } => (isRange(search.range) ? { range: search.range } : {}),
  component: function Exercise() {
    const navigate = exerciseRoute.useNavigate()
    const { range = '6m' } = exerciseRoute.useSearch()
    return (
      <ExercisePage
        id={exerciseRoute.useParams().id}
        range={range}
        onRange={(value) => navigate({ search: (before) => ({ ...before, range: value }), replace: true, resetScroll: false })}
      />
    )
  },
})

const musclesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/muscles',
  validateSearch: (search: Search): { weeks?: WeekCount } => {
    const weeks = String(search.weeks)
    return isWeekCount(weeks) ? { weeks } : {}
  },
  component: function Muscles() {
    const navigate = musclesRoute.useNavigate()
    const { weeks = '26' } = musclesRoute.useSearch()
    return <MusclesPage weeks={weeks} onWeeks={(value) => navigate({ search: (before) => ({ ...before, weeks: value }), replace: true, resetScroll: false })} />
  },
})

const workoutsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/workouts',
  validateSearch: (search: Search): { routine?: string } => (isId(search.routine) ? { routine: search.routine } : {}),
  component: function Workouts() {
    const navigate = workoutsRoute.useNavigate()
    const { routine } = workoutsRoute.useSearch()
    return <WorkoutsPage routine={routine} onRoutine={(value) => navigate({ search: (before) => ({ ...before, routine: value }), replace: true, resetScroll: false })} />
  },
})

const workoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/workouts/$id',
  validateSearch: (search: Search): { exercise?: string } =>
    isId(search.exercise) ? { exercise: search.exercise } : {},
  component: function Workout() {
    const navigate = workoutRoute.useNavigate()
    return (
      <WorkoutPage
        id={workoutRoute.useParams().id}
        exercise={workoutRoute.useSearch().exercise}
        onExercise={(exercise) => navigate({ search: (before) => ({ ...before, exercise }), resetScroll: false })}
        onRemoved={() => navigate({ to: '/workouts' })}
      />
    )
  },
})

const routinesRoute = createRoute({ getParentRoute: () => rootRoute, path: '/routines', component: RoutinesPage })

const newRoutineRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/routines/new',
  validateSearch: (search: Search): { from?: string } => (isId(search.from) ? { from: search.from } : {}),
  component: function NewRoutine() {
    const navigate = newRoutineRoute.useNavigate()
    return (
      <NewRoutinePage
        from={newRoutineRoute.useSearch().from}
        onDone={(id) => (id ? navigate({ to: '/routines/$id', params: { id } }) : navigate({ to: '/routines' }))}
      />
    )
  },
})

const routineRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/routines/$id',
  component: function Routine() {
    const navigate = routineRoute.useNavigate()
    const { id } = routineRoute.useParams()
    return <RoutinePage key={id} id={id} onGone={() => navigate({ to: '/routines' })} />
  },
})

const friendsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/friends', component: FriendsPage })

const compareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/friends/$id',
  validateSearch: (search: Search): { weeks?: WeekCount } => {
    const weeks = String(search.weeks)
    return isWeekCount(weeks) ? { weeks } : {}
  },
  component: function Compare() {
    const navigate = compareRoute.useNavigate()
    const { weeks = '26' } = compareRoute.useSearch()
    return (
      <ComparePage
        id={compareRoute.useParams().id}
        weeks={weeks}
        onWeeks={(value) => navigate({ search: (before) => ({ ...before, weeks: value }), replace: true, resetScroll: false })}
      />
    )
  },
})

const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invites/$token',
  component: function Invite() {
    const navigate = inviteRoute.useNavigate()
    return (
      <InvitePage
        token={inviteRoute.useParams().token}
        onAccepted={(id) => navigate({ to: '/friends/$id', params: { id } })}
      />
    )
  },
})

const bodyWeightRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/body-weight',
  validateSearch: (search: Search): { range?: Range } => (isRange(search.range) ? { range: search.range } : {}),
  component: function BodyWeight() {
    const navigate = bodyWeightRoute.useNavigate()
    const { range = '3m' } = bodyWeightRoute.useSearch()
    return <BodyWeightPage range={range} onRange={(value) => navigate({ search: (before) => ({ ...before, range: value }), replace: true, resetScroll: false })} />
  },
})

const stepsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/steps', component: StepsPage })

const goalsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/goals', component: GoalsPage })

const photosRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/photos',
  validateSearch: (search: Search): PhotoFilters => ({
    ...(isPose(search.pose) && { pose: search.pose }),
    ...(isPhotoView(search.view) && { view: search.view }),
    ...(isDay(search.from) && { from: search.from }),
    ...(isDay(search.to) && { to: search.to }),
    ...(search.add === true && { add: true }),
  }),
  component: function Photos() {
    const navigate = photosRoute.useNavigate()
    return (
      <PhotosPage
        filters={photosRoute.useSearch()}
        onFilters={(search) => navigate({ search, replace: true, resetScroll: false })}
      />
    )
  },
})

const uploadRoute = createRoute({ getParentRoute: () => rootRoute, path: '/upload', component: UploadPage })

const routeTree = rootRoute.addChildren([
  weekRoute,
  exercisesRoute,
  exerciseRoute,
  musclesRoute,
  workoutsRoute,
  workoutRoute,
  routinesRoute,
  newRoutineRoute,
  routineRoute,
  goalsRoute,
  bodyWeightRoute,
  stepsRoute,
  photosRoute,
  friendsRoute,
  compareRoute,
  inviteRoute,
  uploadRoute,
])

/** @param history the address bar, unless a test brings its own */
export const createAppRouter = (history?: RouterHistory) =>
  createRouter({
    routeTree,
    history,
    // Otherwise pages still get what their validateSearch leaves out
    search: { strict: true },
    scrollRestoration: true,
    // Without this, a mistake in one page takes the menu down with it
    defaultErrorComponent: () => (
      <ErrorNotice action={<Button onClick={() => window.location.reload()}>Load it again</Button>}>
        Something went wrong on this page. The other pages still work.
      </ErrorNotice>
    ),
  })

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
