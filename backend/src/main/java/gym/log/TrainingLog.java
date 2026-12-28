package gym.log;

import gym.exercises.Exercise;
import gym.shared.Week;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Everything one person ever logged, and the ways to look it up. What it says about their training is worked out in the
 * packages that build on this one. It is small enough to keep in memory: a year and a half of training four times a week
 * is some six thousand sets.
 */
public final class TrainingLog {

    /** What counts as "lately" when adding up sets and volume. */
    public static final int RECENT_WEEKS = 4;

    private final List<StoredWorkout> workouts;
    private final Map<String, Exercise> exercises;
    private final TreeMap<Week, List<StoredWorkout>> byWeek;

    /** @param exercises every exercise that the workouts and plans mention, by name */
    public TrainingLog(Collection<StoredWorkout> workouts, Map<String, Exercise> exercises) {
        this.workouts = workouts.stream()
                .sorted(Comparator.comparing(stored -> stored.workout().startedAt())).toList();
        this.exercises = exercises;
        this.byWeek = this.workouts.stream().collect(Collectors.groupingBy(stored -> Week.of(stored.date()),
                TreeMap::new, Collectors.toList()));
    }

    public boolean isEmpty() {
        return workouts.isEmpty();
    }

    /** Oldest first, like all lists of workouts. */
    public List<StoredWorkout> workouts() {
        return workouts;
    }

    public Optional<StoredWorkout> workout(UUID id) {
        return workouts.stream().filter(stored -> stored.id().equals(id)).findFirst();
    }

    public Exercise exercise(String name) {
        return exercises.get(name);
    }

    /** Like {@link #lastDay()}, only for a log with something in it. */
    public LocalDate firstDay() {
        return workouts.getFirst().date();
    }

    /** "Lately" counts back from here and not from today, so that an old export gets answers as well. */
    public LocalDate lastDay() {
        return workouts.getLast().date();
    }

    public List<StoredWorkout> since(LocalDate day) {
        return workouts.stream().filter(stored -> !stored.date().isBefore(day)).toList();
    }

    /** The first of the days that count as "lately". */
    public LocalDate recentFrom() {
        return lastDay().minusWeeks(RECENT_WEEKS).plusDays(1);
    }

    /** The last four weeks up to the last workout. Unlike calendar weeks they are never half full. */
    public List<StoredWorkout> recent() {
        return isEmpty() ? List.of() : since(recentFrom());
    }

    public List<StoredWorkout> in(Week week) {
        return byWeek.getOrDefault(week, List.of());
    }

    public Optional<Week> firstWeek() {
        return isEmpty() ? Optional.empty() : Optional.of(byWeek.firstKey());
    }

    public Optional<Week> lastWeek() {
        return isEmpty() ? Optional.empty() : Optional.of(byWeek.lastKey());
    }

    /** Up to the most recent one with a workout, oldest first and with the empty ones in between. */
    public List<Week> lastWeeks(int count) {
        return lastWeek().map(last -> sinceTheStart(last.minus(count - 1L).through(last))).orElse(List.of());
    }

    /** Fewer than asked for when the log doesn't go back that far. */
    public List<Week> weeksBefore(Week week, int count) {
        return sinceTheStart(week.minus(count).through(week.previous()));
    }

    private List<Week> sinceTheStart(List<Week> weeks) {
        return weeks.stream().filter(week -> !isEmpty() && week.compareTo(byWeek.firstKey()) >= 0).toList();
    }
}
