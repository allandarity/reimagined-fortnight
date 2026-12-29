import type {
  LiftStatus,
  LiftVolume,
  MuscleHistory,
  NextSet,
  RoutineOverview,
  WeekPlan,
  WeekReport,
  WeekTotals,
  WorkoutReview,
  WorkoutSummary,
} from '../api/generated'

export const squat = { id: '11111111-1111-4111-8111-111111111111', name: 'Squat (Barbell)', primaryMuscle: 'QUADS' } as const
export const press = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Overhead Press (Barbell)',
  primaryMuscle: 'SHOULDERS',
} as const

export const totals: WeekTotals = {
  start: '2026-12-14',
  workouts: 4,
  workingSets: 72,
  reps: 680,
  volumeKg: 59307.5,
  minutes: 240,
  records: 1,
  liftsCompared: 2,
  liftsImproved: 1,
  averageRpe: 9.75,
}

export const workout: WorkoutSummary = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Legs',
  startedAt: '2026-12-16T10:15:00',
  minutes: 75,
  exercises: 2,
  workingSets: 3,
  volumeKg: 2400,
  records: 0,
  liftsCompared: 1,
  liftsImproved: 1,
  allOutTested: 0,
  allOutSpare: 0,
}

export const weekReport: WeekReport = {
  start: '2026-12-14',
  end: '2026-12-20',
  firstWeek: '2025-06-30',
  lastWeek: '2026-12-14',
  totals,
  previous: { ...totals, start: '2026-12-07' },
  typical: { workouts: 4.25, workingSets: 102.5, volumeKg: 76484, minutes: 298 },
  setTarget: { min: 10, max: 20 },
  muscles: [{ muscle: 'QUADS', sets: 15, previousSets: 16, typicalSets: 11.25 }],
  lifts: [
    { exercise: squat, comparison: { verdict: 'UP', changePercent: 5.1, volumeKg: 3000 } },
    { exercise: press, comparison: { verdict: 'DOWN', changePercent: -2.5, volumeKg: 1200 } },
  ],
  records: [
    {
      kind: 'HEAVIEST_WEIGHT',
      exercise: squat,
      workoutId: '33333333-3333-4333-8333-333333333333',
      date: '2026-12-16',
      weightKg: 135,
      reps: 5,
      value: 135,
      previousValue: 130,
    },
  ],
  workouts: [workout],
  days: ['14', '15', '16', '17', '18', '19', '20'].map((day) => ({
    date: `2026-12-${day}`,
    workingSets: day === '16' ? 72 : 0,
    volumeKg: 0,
    setsSoFar: day < '16' ? 0 : 72,
    typicalSetsSoFar: 80,
  })),
  repZones: [{ min: 6, max: 8, sets: 40, typicalSets: 35 }],
  effort: [],
}

const set = (weightKg: number, reps: number) => ({ type: 'NORMAL', weightKg, reps }) as const

const volume: LiftVolume = {
  recentKg: 1200,
  recentSets: 3,
  recentReps: 24,
  beforeKg: 1000,
  beforeSets: 2.5,
  beforeReps: 20,
  changePercent: 20,
  lastSessionKg: 1250,
  sessionBeforeKg: 1000,
}

export const lifts: LiftStatus[] = [
  {
    exercise: press,
    sessions: 62,
    lastTrained: '2026-12-16',
    trend: 'HOLDING',
    changePercent: 2.1,
    currentE1rmKg: 72,
    bestE1rmKg: 82,
    bestE1rmDate: '2026-05-01',
    sessionsSinceBest: 20,
    recent: [70, 72, 71],
    volume,
    allOutTested: 5,
    allOutSpare: 1,
    nextTarget: {
      reason: 'BUILD_REPS',
      weightKg: 50,
      reps: [9],
      repRange: { min: 8, max: 12 },
      customRange: false,
      basedOn: '2026-12-16',
      skippedLightDay: false,
      lastSets: [set(50, 8)],
      repsSoFar: [7, 8],
    },
  },
  {
    exercise: squat,
    sessions: 15,
    lastTrained: '2026-12-16',
    trend: 'CLIMBING',
    changePercent: 5,
    currentE1rmKg: 150,
    bestE1rmKg: 157,
    bestE1rmDate: '2026-12-16',
    sessionsSinceBest: 0,
    recent: [140, 145, 157],
    volume,
    allOutTested: 6,
    allOutSpare: 4,
    nextTarget: {
      reason: 'TOP_OF_RANGE',
      weightKg: 102.5,
      reps: [11, 11],
      repRange: { min: 8, max: 12 },
      customRange: false,
      basedOn: '2026-12-16',
      skippedLightDay: false,
      lastSets: [set(100, 12), set(100, 12)],
      repsSoFar: [11, 12],
    },
  },
]

export const workoutReview: WorkoutReview = {
  summary: workout,
  exercises: [
    {
      exercise: squat,
      sets: [{ type: 'WARMUP', weightKg: 60, reps: 10 }, set(100, 12), set(100, 12)],
      comparison: {
        verdict: 'UP',
        changePercent: 2.5,
        volumeKg: 2400,
        topSet: set(100, 12),
        previousTopSet: set(100, 11),
        previousDate: '2026-12-09',
      },
      records: [],
      targetResult: { outcome: 'PARTLY', weightKg: 100, reps: [12, 13] },
      nextTarget: lifts[1]!.nextTarget,
    },
    {
      exercise: press,
      sets: [set(50, 8)],
      comparison: { verdict: 'FIRST', volumeKg: 400, topSet: set(50, 8) },
      records: [],
    },
  ],
  muscles: [{ muscle: 'QUADS', sets: 2 }],
  routineHistory: [workout],
}

/** Two heavy sets and a lighter one after it. */
const squatSets: NextSet[] = [
  { kind: 'TARGET', type: 'NORMAL', weightKg: 102.5, reps: 11 },
  { kind: 'TARGET', type: 'NORMAL', weightKg: 102.5, reps: 11 },
  { kind: 'SAME', type: 'FAILURE', weightKg: 80, reps: 14, doneOn: '2026-12-10' },
]
const pressSets: NextSet[] = [
  { kind: 'TARGET', type: 'NORMAL', weightKg: 50, reps: 9 },
  { kind: 'SAME', type: 'NORMAL', weightKg: 40, reps: 10, doneOn: '2026-12-16' },
  { kind: 'EXTRA', type: 'NORMAL', weightKg: 40, reps: 10 },
  { kind: 'SAME', type: 'DROPSET', weightKg: 25, reps: 8, doneOn: '2026-12-16' },
]

export const routines: RoutineOverview = {
  nextId: '44444444-4444-4444-8444-444444444444',
  routines: [
    {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'Lower B',
      saved: false,
      learnable: true,
      current: true,
      sessions: 19,
      lastDone: '2026-12-10',
      daysBetween: 7,
      volumesKg: [10000, 12000],
      exercises: [{ exercise: squat, sets: 3, timesDone: 6, timesPossible: 6, volume, nextTarget: lifts[1]!.nextTarget, nextSets: squatSets }],
    },
  ],
}

export const stuckPress: LiftStatus = {
  ...lifts[0]!,
  trend: 'SLIPPING',
  changePercent: -3.1,
  nextTarget: { ...lifts[0]!.nextTarget!, reason: 'STUCK', weightKg: 52.5, reps: [7], repsSoFar: [8, 8, 7, 8] },
}

export const muscleHistory: MuscleHistory = {
  weeks: ['2026-12-07', '2026-12-14'],
  setTarget: { min: 10, max: 20 },
  rows: [
    {
      muscle: 'SHOULDERS',
      hasTarget: true,
      sets: [6, 6],
      recentSets: 6,
      earlierSets: 5,
      exercises: [{ exercise: press, sets: 6, trend: 'HOLDING', changePercent: 2.1 }],
    },
    {
      muscle: 'QUADS',
      hasTarget: true,
      sets: [12, 15],
      recentSets: 13.5,
      earlierSets: 11,
      exercises: [{ exercise: squat, sets: 13.5, trend: 'CLIMBING', changePercent: 5 }],
    },
    { muscle: 'FOREARMS', hasTarget: false, sets: [1, 1], recentSets: 1, exercises: [] },
  ],
}

export const weekPlan: WeekPlan = {
  start: '2026-12-21',
  end: '2026-12-27',
  setTarget: { min: 10, max: 20 },
  workouts: [
    {
      date: '2026-12-22',
      routine: { id: '44444444-4444-4444-8444-444444444444', name: 'Lower B' },
      exercises: [
        { exercise: squat, sets: 3, usualSets: 3, nextTarget: lifts[1]!.nextTarget, nextSets: squatSets },
        { exercise: press, sets: 4, usualSets: 3, nextTarget: lifts[0]!.nextTarget, nextSets: pressSets },
      ],
    },
  ],
  muscles: [
    { muscle: 'QUADS', hasTarget: true, sets: 3, usualSets: 3 },
    { muscle: 'SHOULDERS', hasTarget: true, sets: 4, usualSets: 3 },
  ],
}
