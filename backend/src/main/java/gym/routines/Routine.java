package gym.routines;

import gym.log.StoredWorkout;
import gym.shared.Median;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Workouts that belong together, such as "Upper A".
 *
 * @param saved whether the plan was set up by hand
 * @param learnable whether the name came back often enough to be a routine without a plan as well
 * @param workouts oldest first
 * @param matched the workouts among them that were recognised by their exercises rather than their name
 */
public record Routine(UUID id, String name, boolean saved, boolean learnable, List<Planned> plan,
                      List<StoredWorkout> workouts, Set<UUID> matched) {

    static final int RECENT_WORKOUTS = 6;

    /** @param exercise by name */
    public record Planned(String exercise, int sets) {
    }

    /** The same name is the same routine, whatever its case or the spaces around it. */
    public static UUID idFor(String name) {
        return UUID.nameUUIDFromBytes(("routine:" + key(name)).getBytes(StandardCharsets.UTF_8));
    }

    static String key(String name) {
        return name.strip().toLowerCase(Locale.ROOT);
    }

    public @Nullable LocalDate lastDone() {
        return workouts.isEmpty() ? null : workouts.getLast().date();
    }

    /** The median of the last few times, or null before the second time. */
    public @Nullable Integer daysBetween() {
        List<StoredWorkout> recent = recentWorkouts();
        List<Double> gaps = IntStream.range(1, recent.size())
                .mapToObj(i -> (double) ChronoUnit.DAYS.between(recent.get(i - 1).date(), recent.get(i).date())).toList();
        return gaps.isEmpty() ? null : (int) Math.round(Median.of(gaps));
    }

    public List<StoredWorkout> recentWorkouts() {
        return lastWorkouts(RECENT_WORKOUTS);
    }

    /** Oldest first, and fewer when it wasn't done that often. */
    public List<StoredWorkout> lastWorkouts(int count) {
        return workouts.subList(Math.max(0, workouts.size() - count), workouts.size());
    }

    /** In how many of the last workouts this exercise was done. */
    public int timesDone(String exercise) {
        return (int) recentWorkouts().stream().filter(stored -> stored.workout().exerciseNames().contains(exercise))
                .count();
    }
}
