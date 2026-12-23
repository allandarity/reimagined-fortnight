package gym.domain;

import gym.domain.Comparison.Performance;
import gym.domain.WeekReport.Average;
import gym.domain.WeekReport.Contribution;
import gym.domain.WeekReport.LiftComparison;
import gym.domain.WeekReport.LiftRecord;
import gym.domain.WeekReport.MuscleHistory;
import gym.domain.WeekReport.MuscleSets;
import gym.domain.WeekReport.Totals;
import gym.domain.WeekReport.TrainedMuscle;
import gym.domain.WorkoutReview.ReviewedExercise;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Everything one person ever logged, and the questions that can be asked about it. It is small enough to work out in
 * memory: a year and a half of training four times a week is some six thousand sets.
 */
public final class TrainingLog {

    private static final int TYPICAL_WEEKS = 4;
    private static final int CURRENT_WEEKS = 6;
    private static final int HISTORY_WORKOUTS = 12;
    private static final int RECENT_WEEKS = LiftVolume.WEEKS;
    private static final int HABIT_WEEKS = 8;
    private static final int SESSIONS_FOR_ADVICE = 6;
    /** As many sessions without a best before a lift that holds counts as stuck. */
    private static final int STUCK_SESSIONS = 6;

    private final List<StoredWorkout> workouts;
    private final Map<String, Lift> lifts;
    private final TreeMap<Week, List<StoredWorkout>> workoutsByWeek;
    private final Map<Week, List<LiftComparison>> comparisonsByWeek;
    private final Map<String, Exercise> exercises;
    private final List<Routine> routines;
    private final Map<UUID, Routine> routineByWorkout;

    /** @param exercises every exercise that the workouts and plans mention, by name */
    public TrainingLog(Collection<StoredWorkout> workouts, Map<String, Exercise> exercises,
                       Collection<SavedRoutine> savedRoutines) {
        this.workouts = workouts.stream()
                .sorted(Comparator.comparing(stored -> stored.workout().startedAt())).toList();
        this.lifts = lifts(this.workouts, exercises);
        this.workoutsByWeek = this.workouts.stream().collect(Collectors.groupingBy(TrainingLog::weekOf,
                TreeMap::new, Collectors.toList()));
        this.comparisonsByWeek = comparisonsByWeek(lifts.values());
        this.exercises = exercises;
        this.routines = Routines.in(this.workouts, savedRoutines);
        this.routineByWorkout = new HashMap<>();
        routines.forEach(routine -> routine.workouts()
                .forEach(stored -> routineByWorkout.put(stored.id(), routine)));
    }

    private static Map<String, Lift> lifts(List<StoredWorkout> workouts, Map<String, Exercise> exercises) {
        Map<Exercise, List<Session>> sessions = new LinkedHashMap<>();
        for (StoredWorkout stored : workouts) {
            sessionsOf(stored).forEach((name, session) ->
                    sessions.computeIfAbsent(exercises.get(name), exercise -> new ArrayList<>()).add(session));
        }
        Map<String, Lift> lifts = new LinkedHashMap<>();
        sessions.forEach((exercise, all) -> lifts.put(exercise.name(), new Lift(exercise, List.copyOf(all))));
        return lifts;
    }

    /** An exercise that comes back later in the same workout is still one session. */
    private static Map<String, Session> sessionsOf(StoredWorkout stored) {
        Map<String, Session> sessions = new LinkedHashMap<>();
        for (Workout.Entry entry : stored.workout().entries()) {
            Session session = new Session(stored.id(), stored.workout().startedAt(), entry.notes(), entry.sets());
            sessions.merge(entry.exerciseName(), session, (first, second) -> new Session(first.workoutId(),
                    first.startedAt(), first.notes() != null ? first.notes() : second.notes(),
                    Stream.concat(first.sets().stream(), second.sets().stream()).toList()));
        }
        return sessions;
    }

    /** The best of each week against the best of the week the lift was last trained before that. */
    private static Map<Week, List<LiftComparison>> comparisonsByWeek(Collection<Lift> lifts) {
        Map<Week, List<LiftComparison>> comparisons = new TreeMap<>();
        for (Lift lift : lifts) {
            TreeMap<Week, List<Session>> weeks = lift.sessions().stream()
                    .filter(session -> session.topSet() != null)
                    .collect(Collectors.groupingBy(session -> Week.of(session.date()), TreeMap::new,
                            Collectors.toList()));
            Performance previous = null;
            for (var week : weeks.entrySet()) {
                Performance current = bestOf(week.getValue());
                comparisons.computeIfAbsent(week.getKey(), key -> new ArrayList<>())
                        .add(new LiftComparison(lift.exercise(), Comparison.between(current, previous)));
                previous = current;
            }
        }
        return comparisons;
    }

    private static Performance bestOf(List<Session> sessions) {
        Session combined = new Session(null, sessions.getLast().startedAt(), null,
                sessions.stream().flatMap(session -> session.sets().stream()).toList());
        return Performance.of(combined);
    }

    public List<Lift> lifts() {
        return lifts.values().stream()
                .sorted(Comparator.comparing((Lift lift) -> lift.sessions().size()).reversed()
                        .thenComparing(lift -> lift.exercise().name())).toList();
    }

    public Optional<Lift> lift(UUID exerciseId) {
        return lifts.values().stream().filter(lift -> lift.exercise().id().equals(exerciseId)).findFirst();
    }

    /** Lifts with a weight that were trained in the last six weeks of the log. */
    public List<Lift> currentLifts() {
        if (workouts.isEmpty()) {
            return List.of();
        }
        var since = workouts.getLast().workout().startedAt().toLocalDate().minusWeeks(CURRENT_WEEKS);
        return lifts().stream().filter(lift -> lift.lastTrained().isAfter(since))
                .filter(lift -> lift.heaviestKg() != null).toList();
    }

    /** What to try with a lift that is stuck, or null when it isn't or was not trained lately. */
    public LiftAdvice advice(Lift lift) {
        Lift.Progress progress = lift.progress();
        boolean stuck = progress.trend() == Lift.Trend.SLIPPING
                || progress.trend() == Lift.Trend.HOLDING && progress.sessionsSinceBest() >= STUCK_SESSIONS;
        NextTarget target = lift.nextTarget();
        if (!stuck || target == null || !currentLifts().contains(lift)) {
            return null;
        }
        List<Session> recent = Routine.last(lift.sessions(), SESSIONS_FOR_ADVICE);
        List<Long> gaps = IntStream.range(1, recent.size())
                .mapToObj(i -> ChronoUnit.DAYS.between(recent.get(i - 1).date(), recent.get(i).date())).toList();
        MuscleGroup muscle = lift.exercise().muscles().primary();
        return LiftAdvice.pick((int) Math.round(Median.of(gaps)), SpareReps.Count.of(recent), volume(lift),
                LiftAdvice.RepDrop.in(recent), muscle, setsPerMuscle(recentWorkouts()).getOrDefault(muscle, 0.0) / RECENT_WEEKS, target.range());
    }

    public LiftVolume volume(Lift lift) {
        return LiftVolume.of(lift.sessions(), Routine.dayOf(workouts.getFirst()), Routine.dayOf(workouts.getLast()));
    }

    /** The last four weeks up to the last workout. Unlike calendar weeks they are never half full. */
    private List<StoredWorkout> recentWorkouts() {
        return workouts.isEmpty() ? List.of() : trainedSince(recentFrom());
    }

    private LocalDate recentFrom() {
        return Routine.dayOf(workouts.getLast()).minusWeeks(RECENT_WEEKS).plusDays(1);
    }

    private List<StoredWorkout> trainedSince(LocalDate from) {
        return workouts.stream().filter(stored -> !Routine.dayOf(stored).isBefore(from)).toList();
    }

    /** Oldest first. */
    public List<WorkoutReview.Summary> workouts() {
        return workouts.stream().map(this::summarize).toList();
    }

    /** The ones in use first, and of those the one done last. */
    public List<RoutineReport> routines() {
        return routines.stream().map(this::report)
                .sorted(Comparator.comparing(RoutineReport::current).reversed()
                        .thenComparing(report -> report.routine().lastDone(),
                                Comparator.nullsFirst(Comparator.reverseOrder()))
                        .thenComparing(report -> report.routine().name())).toList();
    }

    public Optional<RoutineReport> routine(UUID id) {
        return routines.stream().filter(routine -> routine.id().equals(id)).findFirst().map(this::report);
    }

    /** The routine in use that was done longest ago, which in a rotation is the one whose turn it is. */
    public Optional<Routine> nextRoutine() {
        return inTurn().stream().findFirst().map(RoutineReport::routine);
    }

    private List<RoutineReport> inTurn() {
        return routines().stream().filter(RoutineReport::current)
                .sorted(Comparator.comparing(report -> report.routine().lastDone(),
                        Comparator.nullsFirst(Comparator.naturalOrder()))).toList();
    }

    /** A suggestion for the week after this one, or after the last one with a workout if that is later. */
    public WeekPlan planWeekAfter(LocalDate today) {
        Week current = Stream.of(Optional.of(Week.of(today)), lastWeek()).flatMap(Optional::stream)
                .max(Comparator.naturalOrder()).orElseThrow();
        int usual = workoutsPerWeek();
        int before = Math.max(0, usual - workoutsByWeek.getOrDefault(current, List.of()).size());
        Set<Exercise> held = currentLifts().stream().filter(lift -> {
            LiftAdvice advice = advice(lift);
            return advice != null && advice.action() == LiftAdvice.Action.HOLD_VOLUME;
        }).map(Lift::exercise).collect(Collectors.toSet());
        return WeekPlanner.plan(current.next(), inTurn(), before, usual, workoutsPerWeekday(), held);
    }

    /** The median of the last weeks before the one that may still be going. */
    private int workoutsPerWeek() {
        List<Integer> counts = lastWeek().map(last -> last.minus(HABIT_WEEKS).through(last.previous())).orElse(List.of())
                .stream().filter(week -> week.compareTo(workoutsByWeek.firstKey()) >= 0)
                .map(week -> workoutsByWeek.getOrDefault(week, List.of()).size()).toList();
        return counts.isEmpty() ? Math.max(1, routines.size()) : (int) Math.clamp(Math.round(Median.of(counts)), 1, 7);
    }

    private int[] workoutsPerWeekday() {
        int[] counts = new int[7];
        if (!workouts.isEmpty()) {
            trainedSince(Routine.dayOf(workouts.getLast()).minusWeeks(HABIT_WEEKS))
                    .forEach(stored -> counts[Routine.dayOf(stored).getDayOfWeek().ordinal()]++);
        }
        return counts;
    }

    private RoutineReport report(Routine routine) {
        boolean current = routine.lastDone() == null
                || routine.lastDone().isAfter(Routine.dayOf(workouts.getLast()).minusWeeks(CURRENT_WEEKS));
        return new RoutineReport(routine, current, routine.plan().stream().map(planned -> {
            Lift lift = lifts.get(planned.exercise());
            return new RoutineReport.PlannedLift(exercises.get(planned.exercise()), planned.sets(),
                    routine.timesDone(planned.exercise()), lift, lift == null ? null : volume(lift));
        }).toList(), routine.recentWorkouts().stream()
                .map(stored -> workingSets(List.of(stored)).stream().mapToDouble(LoggedSet::volumeKg).sum()).toList());
    }

    public Optional<RoutineReport.Detail> routineDetail(UUID id) {
        return routine(id).map(report -> new RoutineReport.Detail(report,
                report.routine().workouts().stream().map(this::summarize).toList(), attendance(report.routine())));
    }

    private List<RoutineReport.Attendance> attendance(Routine routine) {
        List<Workout> recent = Routine.last(routine.workouts(), HISTORY_WORKOUTS).stream()
                .map(StoredWorkout::workout).toList();
        Set<String> planned = routine.plan().stream().map(Routine.Planned::exercise).collect(Collectors.toSet());
        return recent.stream().flatMap(workout -> workout.exerciseNames().stream()).distinct()
                .map(name -> new RoutineReport.Attendance(exercises.get(name), planned.contains(name),
                        recent.stream().map(workout -> workout.workingSets(name)).toList(),
                        recent.stream().map(workout -> workout.volumeKg(name)).toList()))
                .sorted(Comparator.comparing((RoutineReport.Attendance row) ->
                        row.sets().stream().filter(sets -> sets > 0).count()).reversed()).toList();
    }

    public Optional<WorkoutReview> review(UUID workoutId) {
        return workouts.stream().filter(stored -> stored.id().equals(workoutId)).findFirst()
                .map(stored -> new WorkoutReview(summarize(stored), reviewedExercises(stored),
                        setsPerMuscle(List.of(stored)), routineHistory(stored)));
    }

    private List<WorkoutReview.Summary> routineHistory(StoredWorkout stored) {
        Routine routine = routineByWorkout.get(stored.id());
        if (routine == null) {
            return List.of(summarize(stored));
        }
        return Routine.last(routine.workouts().subList(0, routine.workouts().indexOf(stored) + 1), HISTORY_WORKOUTS)
                .stream().map(this::summarize).toList();
    }

    private List<ReviewedExercise> reviewedExercises(StoredWorkout stored) {
        return liftsIn(stored).map(lift -> new ReviewedExercise(lift.exercise(), sessionIn(stored, lift),
                lift.checkedSets(sessionIn(stored, lift)), lift.compareWithPrevious(stored.id()), lift.recordsIn(stored.id()),
                lift.targetAfter(stored.id()))).toList();
    }

    private Stream<Lift> liftsIn(StoredWorkout stored) {
        return stored.workout().entries().stream().map(Workout.Entry::exerciseName).distinct()
                .map(lifts::get);
    }

    private static Session sessionIn(StoredWorkout stored, Lift lift) {
        return lift.sessions().stream().filter(session -> session.workoutId().equals(stored.id())).findFirst()
                .orElseThrow();
    }

    private WorkoutReview.Summary summarize(StoredWorkout stored) {
        List<Lift> trained = liftsIn(stored).toList();
        List<Session> sessions = trained.stream().map(lift -> sessionIn(stored, lift)).toList();
        List<Comparison> comparisons = trained.stream().filter(lift -> sessionIn(stored, lift).topSet() != null)
                .map(lift -> lift.compareWithPrevious(stored.id())).filter(Comparison::hasPrevious).toList();
        return new WorkoutReview.Summary(stored, trained.size(),
                sessions.stream().mapToInt(session -> session.workingSets().size()).sum(),
                sessions.stream().mapToDouble(Session::volumeKg).sum(),
                (int) trained.stream().filter(lift -> !lift.recordsIn(stored.id()).isEmpty()).count(),
                comparisons.size(), (int) comparisons.stream().filter(Comparison::isImprovement).count(),
                Session.averageRpe(sessions.stream().flatMap(session -> session.sets().stream())),
                SpareReps.Count.of(sessions), routineByWorkout.get(stored.id()));
    }

    public Optional<Week> lastWeek() {
        return workoutsByWeek.isEmpty() ? Optional.empty() : Optional.of(workoutsByWeek.lastKey());
    }

    public WeekReport week(Week week) {
        Week first = workoutsByWeek.isEmpty() ? null : workoutsByWeek.firstKey();
        List<LoggedSet> sets = workingSets(workoutsByWeek.getOrDefault(week, List.of()));
        List<List<LoggedSet>> before = weeksBefore(week).stream()
                .map(earlier -> workingSets(workoutsByWeek.getOrDefault(earlier, List.of()))).toList();
        return new WeekReport(week, first, lastWeek().orElse(null), totals(week), totals(week.previous()),
                typical(week), muscles(week), comparisons(week), records(week),
                workoutsByWeek.getOrDefault(week, List.of()).stream().map(this::summarize).toList(), days(week),
                SetBucket.byReps(sets, before), SetBucket.byRpe(sets, before));
    }

    private static List<LoggedSet> workingSets(List<StoredWorkout> trained) {
        return trained.stream().flatMap(stored -> stored.workout().entries().stream())
                .flatMap(entry -> entry.sets().stream()).filter(LoggedSet::isWorking).toList();
    }

    private List<WeekReport.Day> days(Week week) {
        return week.start().datesUntil(week.end().plusDays(1)).map(date -> {
            long day = ChronoUnit.DAYS.between(week.start(), date);
            List<LoggedSet> sets = workingSets(trainedBetween(week, day, day));
            return new WeekReport.Day(date, sets.size(), sets.stream().mapToDouble(LoggedSet::volumeKg).sum(),
                    workingSets(trainedBetween(week, 0, day)).size(),
                    mean(weeksBefore(week), earlier -> workingSets(trainedBetween(earlier, 0, day)).size()));
        }).toList();
    }

    /** @param from days since Monday, like to, which is included */
    private List<StoredWorkout> trainedBetween(Week week, long from, long to) {
        return workoutsByWeek.getOrDefault(week, List.of()).stream().filter(stored -> {
            long day = ChronoUnit.DAYS.between(week.start(), Routine.dayOf(stored));
            return day >= from && day <= to;
        }).toList();
    }

    /** The last weeks up to the most recent one with a workout, oldest first and with the empty ones in between. */
    public List<Totals> recentWeeks(int count) {
        return recent(count).stream().map(this::totals).toList();
    }

    public MuscleHistory muscleHistory(int count) {
        List<Week> weeks = recent(count);
        List<Map<MuscleGroup, Double>> sets = weeks.stream().map(this::setsPerMuscle).toList();
        if (weeks.isEmpty()) {
            return new MuscleHistory(weeks, List.of());
        }
        LocalDate from = recentFrom();
        Map<MuscleGroup, Double> recent = setsPerMuscle(recentWorkouts());
        Map<MuscleGroup, Double> earlier = setsPerMuscle(trainedSince(weeks.getFirst().start()).stream()
                .filter(stored -> Routine.dayOf(stored).isBefore(from)).toList());
        double weeksEarlier = ChronoUnit.DAYS.between(weeks.getFirst().start(), from) / 7.0;
        return new MuscleHistory(weeks, Stream.of(MuscleGroup.values())
                .filter(muscle -> muscle.hasTarget() || sets.stream().anyMatch(week -> week.containsKey(muscle)))
                .map(muscle -> new TrainedMuscle(muscle,
                        sets.stream().map(week -> week.getOrDefault(muscle, 0.0)).toList(),
                        recent.getOrDefault(muscle, 0.0) / RECENT_WEEKS,
                        weeksEarlier < 1 ? null : earlier.getOrDefault(muscle, 0.0) / weeksEarlier,
                        contributions(muscle))).toList());
    }

    private List<Contribution> contributions(MuscleGroup muscle) {
        List<StoredWorkout> recent = recentWorkouts();
        return lifts.values().stream().map(lift -> {
            int sets = recent.stream().mapToInt(stored -> stored.workout().workingSets(lift.exercise().name())).sum();
            return new Contribution(lift, sets * lift.exercise().muscles().shareOfSet(muscle) / RECENT_WEEKS);
        }).filter(contribution -> contribution.sets() > 0)
                .sorted(Comparator.comparing(Contribution::sets).reversed()).toList();
    }

    private List<Week> recent(int count) {
        if (workoutsByWeek.isEmpty()) {
            return List.of();
        }
        Week last = workoutsByWeek.lastKey();
        Week wanted = last.minus(count - 1L);
        Week first = workoutsByWeek.firstKey();
        return (wanted.compareTo(first) < 0 ? first : wanted).through(last);
    }

    private Totals totals(Week week) {
        List<StoredWorkout> trained = workoutsByWeek.getOrDefault(week, List.of());
        List<LoggedSet> sets = workingSets(trained);
        List<Comparison> comparisons = comparisons(week).stream().map(LiftComparison::comparison)
                .filter(Comparison::hasPrevious).toList();
        return new Totals(week, trained.size(), sets.size(),
                sets.stream().map(LoggedSet::reps).filter(Objects::nonNull).mapToInt(Integer::intValue).sum(),
                sets.stream().mapToDouble(LoggedSet::volumeKg).sum(),
                trained.stream().mapToLong(stored -> stored.workout().minutes()).sum(),
                (int) records(week).stream().map(record -> record.exercise().id()).distinct().count(),
                comparisons.size(), (int) comparisons.stream().filter(Comparison::isImprovement).count(),
                Session.averageRpe(sets.stream()));
    }

    /** The weeks that count as "usual" for a week: the four before it, as far as the log goes back. */
    private List<Week> weeksBefore(Week week) {
        if (workoutsByWeek.isEmpty()) {
            return List.of();
        }
        return week.minus(TYPICAL_WEEKS).through(week.previous()).stream()
                .filter(earlier -> earlier.compareTo(workoutsByWeek.firstKey()) >= 0).toList();
    }

    private Average typical(Week week) {
        List<Totals> before = weeksBefore(week).stream().map(this::totals).toList();
        return new Average(mean(before, Totals::workouts), mean(before, Totals::workingSets),
                mean(before, Totals::volumeKg), mean(before, Totals::minutes));
    }

    private static <T> double mean(List<T> values, ToDoubleFunction<T> value) {
        return values.stream().mapToDouble(value).average().orElse(0);
    }

    /** Every muscle trained this week or lately, so that a muscle that got skipped shows up as zero. */
    private List<MuscleSets> muscles(Week week) {
        Map<MuscleGroup, Double> now = setsPerMuscle(week);
        Map<MuscleGroup, Double> previous = setsPerMuscle(week.previous());
        List<Map<MuscleGroup, Double>> before = weeksBefore(week).stream().map(this::setsPerMuscle).toList();
        return Stream.of(MuscleGroup.values())
                .filter(muscle -> now.containsKey(muscle)
                        || before.stream().anyMatch(sets -> sets.containsKey(muscle)))
                .map(muscle -> new MuscleSets(muscle, now.getOrDefault(muscle, 0.0),
                        previous.getOrDefault(muscle, 0.0), mean(before, sets -> sets.getOrDefault(muscle, 0.0))))
                .toList();
    }

    private Map<MuscleGroup, Double> setsPerMuscle(Week week) {
        return setsPerMuscle(workoutsByWeek.getOrDefault(week, List.of()));
    }

    private Map<MuscleGroup, Double> setsPerMuscle(List<StoredWorkout> trained) {
        Map<MuscleGroup, Double> sets = new EnumMap<>(MuscleGroup.class);
        for (StoredWorkout stored : trained) {
            for (Workout.Entry entry : stored.workout().entries()) {
                Muscles muscles = lifts.get(entry.exerciseName()).exercise().muscles();
                long working = entry.sets().stream().filter(LoggedSet::isWorking).count();
                for (MuscleGroup muscle : MuscleGroup.values()) {
                    double share = muscle.isTrainedInSets() ? muscles.shareOfSet(muscle) : 0;
                    if (share > 0 && working > 0) {
                        sets.merge(muscle, working * share, Double::sum);
                    }
                }
            }
        }
        return sets;
    }

    /** Biggest gain first, and lifts that can't be compared last. */
    private List<LiftComparison> comparisons(Week week) {
        return comparisonsByWeek.getOrDefault(week, List.of()).stream()
                .sorted(Comparator.comparing((LiftComparison lift) -> lift.comparison().changePercent(),
                        Comparator.nullsLast(Comparator.reverseOrder()))).toList();
    }

    private List<LiftRecord> records(Week week) {
        return lifts.values().stream().flatMap(lift -> lift.records().stream()
                        .filter(record -> Week.of(record.date()).equals(week))
                        .map(record -> new LiftRecord(lift.exercise(), record)))
                .sorted(Comparator.comparing((LiftRecord lift) -> lift.record().date()).reversed()
                        .thenComparing(lift -> lift.exercise().name())
                        .thenComparing(lift -> lift.record().kind())).toList();
    }

    private static Week weekOf(StoredWorkout stored) {
        return Week.of(stored.workout().startedAt().toLocalDate());
    }
}
