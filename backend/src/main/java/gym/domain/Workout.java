package gym.domain;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/**
 * A workout as it appears in an export. Two of them are equal when nothing was edited in between, which is how an import
 * knows what to leave alone.
 *
 * @param startedAt wall clock time, as exports carry no time zone. It identifies the workout: nobody starts two at once.
 */
public record Workout(String title, String description, LocalDateTime startedAt, LocalDateTime endedAt,
                      List<Entry> entries) {

    /** One exercise within a workout. */
    public record Entry(String exerciseName, Integer supersetId, String notes, List<LoggedSet> sets) {
    }

    /** In the order they were first done. */
    List<String> exerciseNames() {
        return entries.stream().map(Entry::exerciseName).distinct().toList();
    }

    double volumeKg(String exercise) {
        return entries.stream().filter(entry -> entry.exerciseName().equals(exercise))
                .flatMap(entry -> entry.sets().stream()).mapToDouble(LoggedSet::volumeKg).sum();
    }

    int workingSets(String exercise) {
        return (int) entries.stream().filter(entry -> entry.exerciseName().equals(exercise))
                .flatMap(entry -> entry.sets().stream()).filter(LoggedSet::isWorking).count();
    }

    long minutes() {
        return Duration.between(startedAt, endedAt).toMinutes();
    }
}
