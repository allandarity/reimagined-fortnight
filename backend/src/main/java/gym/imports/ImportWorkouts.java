package gym.imports;

import gym.exercises.Exercise;
import gym.exercises.ExerciseStore;
import gym.exercises.MuscleGuess;
import gym.log.StoredWorkout;
import gym.log.Workout;
import gym.log.WorkoutStore;
import gym.shared.UserId;
import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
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

    private final HevyCsvParser parser;
    private final ImportStore imports;
    private final WorkoutStore workouts;
    private final ExerciseStore exercises;

    ImportWorkouts(HevyCsvParser parser, ImportStore imports, WorkoutStore workouts, ExerciseStore exercises) {
        this.parser = parser;
        this.imports = imports;
        this.workouts = workouts;
        this.exercises = exercises;
    }

    @Transactional
    public Result importFile(UserId user, String fileName, InputStream file) {
        ParsedExport export = parser.parse(file);
        imports.lock(user);
        List<Exercise> newExercises = addNewExercises(user, export.workouts());

        Map<LocalDateTime, StoredWorkout> known = workouts.all(user).stream()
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
        save(user, added, updated);

        ImportRecord record = new ImportRecord(UUID.randomUUID(), fileName,
                Instant.now().truncatedTo(ChronoUnit.MILLIS), export.rowsRead(), added.size(), updated.size(),
                export.workouts().size() - added.size() - updated.size(), export.rejectedRows().size());
        imports.add(user, record);
        UUID latest = export.workouts().stream().map(Workout::startedAt).max(Comparator.naturalOrder())
                .map(startedAt -> known.get(startedAt).id()).orElse(null);
        return new Result(record, export.rejectedRows(), newExercises, latest);
    }

    private List<Exercise> addNewExercises(UserId user, List<Workout> workouts) {
        Map<String, Exercise> known = exercises.all(user);
        List<Exercise> added = workouts.stream().flatMap(workout -> workout.exerciseNames().stream()).distinct()
                .filter(name -> !known.containsKey(name)).sorted()
                .map(name -> new Exercise(UUID.randomUUID(), name, MuscleGuess.forExercise(name), false, null))
                .toList();
        exercises.add(user, added);
        return added;
    }

    private void save(UserId user, Collection<StoredWorkout> added, Collection<StoredWorkout> updated) {
        Map<String, UUID> exerciseIds = exercises.all(user).values().stream()
                .collect(Collectors.toMap(Exercise::name, Exercise::id));
        workouts.save(user, added, exerciseIds);
        workouts.save(user, updated, exerciseIds);
    }

    @Transactional(readOnly = true)
    public List<ImportRecord> recentImports(UserId user) {
        return imports.last(user, IMPORTS_SHOWN);
    }
}
