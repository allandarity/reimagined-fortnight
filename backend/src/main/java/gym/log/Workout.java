package gym.log;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * A workout as it appears in an export. Two of them are equal when nothing was edited in between, which is how an import
 * knows what to leave alone.
 *
 * @param startedAt wall clock time, as exports carry no time zone. It identifies the workout: nobody starts two at once.
 */
public record Workout(String title, @Nullable String description, LocalDateTime startedAt, LocalDateTime endedAt,
                      List<Entry> entries) {

    /**
     * How far a workout can move when only its content says that it is the same. A guess: enough to put it on the right day, and
     * mostly too short for doing a routine again.
     */
    private static final Duration FURTHEST_MOVE = Duration.ofDays(3);

    /** The title of a workout that has none in the export. */
    public static final String UNTITLED = "Workout";

    /** One exercise within a workout. */
    public record Entry(String exerciseName, @Nullable Integer supersetId, @Nullable String notes,
                        List<LoggedSet> sets) {
    }

    /** In the order they were first done. */
    public List<String> exerciseNames() {
        return entries.stream().map(Entry::exerciseName).distinct().toList();
    }

    public Stream<LoggedSet> workingSets() {
        return entries.stream().flatMap(entry -> entry.sets().stream()).filter(LoggedSet::isWorking);
    }

    public Stream<LoggedSet> workingSets(String exercise) {
        return entries.stream().filter(entry -> entry.exerciseName().equals(exercise))
                .flatMap(entry -> entry.sets().stream()).filter(LoggedSet::isWorking);
    }

    /**
     * Whether this is the other one with a changed start time. It is when they overlap: nobody does two at once, so then the sets
     * may have been edited as well. It also is when they are a few days apart and nothing else is different.
     */
    public boolean isMoved(Workout other) {
        boolean overlaps = startedAt.isBefore(other.endedAt) && other.startedAt.isBefore(endedAt);
        boolean close = Duration.between(startedAt, other.startedAt).abs().compareTo(FURTHEST_MOVE) <= 0;
        return overlaps
                || (close && title.equals(other.title) && minutes() == other.minutes() && entries.equals(other.entries));
    }

    public long minutes() {
        return Duration.between(startedAt, endedAt).toMinutes();
    }
}
