package gym.weeks;

import gym.exercises.MuscleGroup;
import gym.lifts.Comparison;
import gym.lifts.Comparison.Performance;
import gym.lifts.Lift;
import gym.lifts.Lifts;
import gym.lifts.Session;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.muscles.MuscleSets;
import gym.shared.Week;
import gym.weeks.WeekReport.Average;
import gym.weeks.WeekReport.ComparedLift;
import gym.weeks.WeekReport.Day;
import gym.weeks.WeekReport.LiftRecord;
import gym.weeks.WeekReport.TrainedMuscle;
import gym.workouts.WorkoutReviews;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** How each week went, against the weeks before it. */
public final class WeekReports {

    /** How many weeks before it make up a usual week. */
    private static final int TYPICAL_WEEKS = 4;

    private final TrainingLog log;
    private final MuscleSets muscles;
    private final WorkoutReviews workouts;
    private final Map<Week, List<ComparedLift>> comparisons = new HashMap<>();
    private final Map<Week, List<LiftRecord>> records = new HashMap<>();

    public WeekReports(TrainingLog log, Lifts lifts, MuscleSets muscles, WorkoutReviews workouts) {
        this.log = log;
        this.muscles = muscles;
        this.workouts = workouts;
        for (Lift lift : lifts.all()) {
            compareWeeks(lift);
            lift.records().forEach(record -> records.computeIfAbsent(Week.of(record.date()), week -> new ArrayList<>())
                    .add(new LiftRecord(lift.exercise(), record)));
        }
    }

    private void compareWeeks(Lift lift) {
        TreeMap<Week, List<Session>> weeks = lift.sessions().stream().filter(session -> session.topSet() != null)
                .collect(Collectors.groupingBy(session -> Week.of(session.date()), TreeMap::new, Collectors.toList()));
        Performance previous = null;
        for (var week : weeks.entrySet()) {
            Performance current = bestOf(week.getValue());
            comparisons.computeIfAbsent(week.getKey(), key -> new ArrayList<>())
                    .add(new ComparedLift(lift.exercise(), Comparison.between(current, previous)));
            previous = current;
        }
    }

    private static Performance bestOf(List<Session> sessions) {
        Session last = sessions.getLast();
        return Performance.of(new Session(last.workoutId(), last.startedAt(), last.notes(),
                sessions.stream().flatMap(session -> session.sets().stream()).toList()));
    }

    public WeekReport report(Week week) {
        List<LoggedSet> sets = workingSets(log.in(week));
        List<List<LoggedSet>> before = usualWeeks(week).stream().map(earlier -> workingSets(log.in(earlier))).toList();
        return new WeekReport(week, log.firstWeek().orElse(null), log.lastWeek().orElse(null), totals(week),
                totals(week.previous()), typical(week), muscles(week), biggestGainFirst(week), newestFirst(week),
                workouts.summarize(log.in(week)), days(week), SetBucket.byReps(sets, before),
                SetBucket.byRpe(sets, before));
    }

    /** The last weeks up to the most recent one with a workout, oldest first and with the empty ones in between. */
    public List<WeekTotals> last(int count) {
        return log.lastWeeks(count).stream().map(this::totals).toList();
    }

    private WeekTotals totals(Week week) {
        List<StoredWorkout> trained = log.in(week);
        List<LoggedSet> sets = workingSets(trained);
        List<Comparison> compared = comparisons.getOrDefault(week, List.of()).stream().map(ComparedLift::comparison)
                .filter(Comparison::hasPrevious).toList();
        return new WeekTotals(week, trained.size(), sets.size(),
                sets.stream().map(LoggedSet::reps).filter(Objects::nonNull).mapToInt(Integer::intValue).sum(),
                sets.stream().mapToDouble(LoggedSet::volumeKg).sum(),
                trained.stream().mapToLong(stored -> stored.workout().minutes()).sum(),
                (int) records.getOrDefault(week, List.of()).stream().map(record -> record.exercise().id()).distinct()
                        .count(),
                compared.size(), (int) compared.stream().filter(Comparison::isImprovement).count(),
                Session.averageRpe(sets.stream()));
    }

    private static List<LoggedSet> workingSets(List<StoredWorkout> workouts) {
        return workouts.stream().flatMap(stored -> stored.workout().workingSets()).toList();
    }

    private List<Week> usualWeeks(Week week) {
        return log.weeksBefore(week, TYPICAL_WEEKS);
    }

    private Average typical(Week week) {
        List<WeekTotals> before = usualWeeks(week).stream().map(this::totals).toList();
        return new Average(mean(before, WeekTotals::workouts), mean(before, WeekTotals::workingSets),
                mean(before, WeekTotals::volumeKg), mean(before, WeekTotals::minutes));
    }

    private static <T> double mean(List<T> values, ToDoubleFunction<T> value) {
        return values.stream().mapToDouble(value).average().orElse(0);
    }

    /** Every muscle trained this week or lately, so that a muscle that got skipped shows up as zero. */
    private List<TrainedMuscle> muscles(Week week) {
        Map<MuscleGroup, Double> now = muscles.in(week);
        Map<MuscleGroup, Double> previous = muscles.in(week.previous());
        List<Map<MuscleGroup, Double>> before = usualWeeks(week).stream().map(muscles::in).toList();
        return Stream.of(MuscleGroup.values())
                .filter(muscle -> now.containsKey(muscle)
                        || before.stream().anyMatch(sets -> sets.containsKey(muscle)))
                .map(muscle -> new TrainedMuscle(muscle, now.getOrDefault(muscle, 0.0),
                        previous.getOrDefault(muscle, 0.0), mean(before, sets -> sets.getOrDefault(muscle, 0.0))))
                .toList();
    }

    /** With the lifts that can't be compared last. */
    private List<ComparedLift> biggestGainFirst(Week week) {
        return comparisons.getOrDefault(week, List.of()).stream()
                .sorted(Comparator.comparing((ComparedLift lift) -> lift.comparison().changePercent(),
                        Comparator.nullsLast(Comparator.reverseOrder()))).toList();
    }

    private List<LiftRecord> newestFirst(Week week) {
        return records.getOrDefault(week, List.of()).stream()
                .sorted(Comparator.comparing((LiftRecord lift) -> lift.record().date()).reversed()
                        .thenComparing(lift -> lift.exercise().name())
                        .thenComparing(lift -> lift.record().kind())).toList();
    }

    private List<Day> days(Week week) {
        return week.start().datesUntil(week.end().plusDays(1)).map(date -> {
            int day = date.getDayOfWeek().ordinal();
            List<LoggedSet> sets = workingSets(log.in(week).stream()
                    .filter(stored -> stored.date().equals(date)).toList());
            return new Day(date, sets.size(), sets.stream().mapToDouble(LoggedSet::volumeKg).sum(),
                    setsUpTo(day, week), mean(usualWeeks(week), earlier -> setsUpTo(day, earlier)));
        }).toList();
    }

    /** @param day counted from Monday, which is 0 */
    private int setsUpTo(int day, Week week) {
        LocalDate last = week.start().plusDays(day);
        return workingSets(log.in(week).stream().filter(stored -> !stored.date().isAfter(last)).toList()).size();
    }
}
