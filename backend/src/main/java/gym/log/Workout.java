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

    public long minutes() {
        return Duration.between(startedAt, endedAt).toMinutes();
    }
}
