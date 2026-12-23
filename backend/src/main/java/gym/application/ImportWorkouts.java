package gym.application;

import gym.domain.Exercise;
import gym.domain.ExportParser;
import gym.domain.ExportParser.ParsedExport;
import gym.domain.ExportParser.RejectedRow;
import gym.domain.ImportRecord;
import gym.domain.MuscleGuess;
import gym.domain.StoredWorkout;
import gym.domain.UserId;
import gym.domain.Workout;
import gym.domain.WorkoutStore;
import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Brings the log up to date with an export. Exports hold the whole history, so this adds what is new, replaces what was
 * edited and leaves the rest alone. Nothing is removed: a workout missing from a file is no proof it was deleted.
 */
@Service
public class ImportWorkouts {

    /** @param latestWorkoutId the most recent workout in the file, null when it has none */
    public record Result(ImportRecord record, List<RejectedRow> rejectedRows, List<Exercise> newExercises,
                         UUID latestWorkoutId) {
    }

    private static final int IMPORTS_SHOWN = 20;

    private final ExportParser parser;
    private final WorkoutStore store;

    ImportWorkouts(ExportParser parser, WorkoutStore store) {
        this.parser = parser;
        this.store = store;
    }

    @Transactional
    public Result importFile(UserId user, String fileName, InputStream file) {
        ParsedExport export = parser.parse(file);
        store.lock(user);
        List<Exercise> newExercises = addNewExercises(user, export.workouts());

        Map<LocalDateTime, StoredWorkout> known = store.workouts(user).stream()
                .collect(Collectors.toMap(stored -> stored.workout().startedAt(), Function.identity()));
        List<StoredWorkout> added = new ArrayList<>();
        List<StoredWorkout> updated = new ArrayList<>();
        for (Workout workout : export.workouts()) {
            StoredWorkout existing = known.get(workout.startedAt());
            if (existing == null) {
                added.add(new StoredWorkout(UUID.randomUUID(), workout));
                known.put(workout.startedAt(), added.getLast());
            } else if (!existing.workout().equals(workout)) {
                updated.add(new StoredWorkout(existing.id(), workout));
            }
        }
        store.save(user, added);
        store.save(user, updated);

        ImportRecord record = new ImportRecord(UUID.randomUUID(), fileName,
                Instant.now().truncatedTo(ChronoUnit.MILLIS), export.rowsRead(), added.size(), updated.size(),
                export.workouts().size() - added.size() - updated.size(), export.rejectedRows().size());
        store.addImport(user, record);
        UUID latest = export.workouts().stream().map(Workout::startedAt).max(Comparator.naturalOrder())
                .map(startedAt -> known.get(startedAt).id()).orElse(null);
        return new Result(record, export.rejectedRows(), newExercises, latest);
    }

    private List<Exercise> addNewExercises(UserId user, List<Workout> workouts) {
        Map<String, Exercise> known = store.exercises(user);
        List<Exercise> added = workouts.stream().flatMap(workout -> workout.entries().stream())
                .map(Workout.Entry::exerciseName).distinct().filter(name -> !known.containsKey(name)).sorted()
                .map(name -> new Exercise(UUID.randomUUID(), name, MuscleGuess.forExercise(name), false, null))
                .toList();
        store.addExercises(user, added);
        return added;
    }

    @Transactional(readOnly = true)
    public List<ImportRecord> recentImports(UserId user) {
        return store.imports(user, IMPORTS_SHOWN);
    }
}
