package gym.imports;

import gym.exercises.Exercise;
import gym.exercises.ExerciseEntity;
import gym.exercises.ExerciseRepository;
import gym.log.Workout;
import gym.log.WorkoutEntity;
import gym.log.WorkoutRepository;
import gym.shared.UserId;
import java.io.InputStream;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Brings the log up to date with an export. Exports hold the whole history, so this adds what is new, replaces what was
 * edited and leaves the rest alone. Nothing is removed: a workout missing from a file is no proof it was deleted. It can have
 * another start time by now, and then it moves.
 */
@Service
public class ImportWorkouts {

    /** @param latestWorkoutId the most recent workout in the file, null when it has none */
    public record Result(ImportRecord record, List<RejectedRow> rejectedRows, List<Exercise> newExercises,
                         @Nullable UUID latestWorkoutId) {
    }

    private static final int IMPORTS_SHOWN = 20;

    private final HevyCsvParser parser;
    private final ImportRepository imports;
    private final WorkoutRepository workouts;
    private final ExerciseRepository exercises;
    private final Clock clock;

    ImportWorkouts(HevyCsvParser parser, ImportRepository imports, WorkoutRepository workouts,
                   ExerciseRepository exercises, Clock clock) {
        this.parser = parser;
        this.imports = imports;
        this.workouts = workouts;
        this.exercises = exercises;
        this.clock = clock;
    }

    @Transactional
    public Result importFile(UserId user, String fileName, InputStream file) {
        ParsedExport export = parser.parse(file);
        imports.lock(user.value());
        Map<String, ExerciseEntity> known = exercises.findByUserId(user.value()).stream()
                .collect(Collectors.toMap(ExerciseEntity::name, Function.identity()));
        List<ExerciseEntity> newExercises = exercises.saveAll(export.workouts().stream()
                .flatMap(workout -> workout.exerciseNames().stream()).distinct().sorted()
                .filter(name -> !known.containsKey(name)).map(name -> new ExerciseEntity(user.value(), name)).toList());
        newExercises.forEach(exercise -> known.put(exercise.name(), exercise));

        Map<LocalDateTime, WorkoutEntity> log = workouts.findLog(user.value()).stream()
                .collect(Collectors.toMap(WorkoutEntity::startedAt, Function.identity()));
        Map<WorkoutEntity, Workout> missing = missingFrom(export.workouts(), log.values());
        int added = 0;
        int updated = 0;
        for (Workout workout : export.workouts()) {
            WorkoutEntity existing = log.get(workout.startedAt());
            if (existing == null) {
                existing = movedTo(workout, missing);
                if (existing != null) {
                    missing.remove(existing);
                    log.put(workout.startedAt(), existing);
                }
            }
            if (existing == null) {
                log.put(workout.startedAt(), workouts.save(new WorkoutEntity(user.value(), workout, known)));
                added++;
            } else if (!existing.toWorkout().equals(workout)) {
                existing.update(workout, known);
                updated++;
            }
        }

        ImportRecord record = new ImportRecord(UUID.randomUUID(), fileName,
                clock.instant().truncatedTo(ChronoUnit.MILLIS), export.rowsRead(), added, updated,
                export.workouts().size() - added - updated, export.rejectedRows().size());
        imports.save(new ImportEntity(user.value(), record));
        UUID latest = export.workouts().stream().map(Workout::startedAt).max(Comparator.naturalOrder())
                .map(startedAt -> log.get(startedAt).id()).orElse(null);
        return new Result(record, export.rejectedRows(), newExercises.stream().map(ExerciseEntity::toExercise).toList(),
                latest);
    }

    /**
     * What is in the log but not in the file, as far back as the file goes. Whoever uploads only a part of their history still has
     * the rest. A day of room, as the first workout can be the one that moved.
     */
    private static Map<WorkoutEntity, Workout> missingFrom(List<Workout> file, Collection<WorkoutEntity> log) {
        Set<LocalDateTime> starts = file.stream().map(Workout::startedAt).collect(Collectors.toSet());
        return starts.stream().min(Comparator.naturalOrder()).map(first -> first.minusDays(1))
                .map(from -> log.stream()
                        .filter(workout -> !starts.contains(workout.startedAt()) && workout.startedAt().isAfter(from))
                        .collect(Collectors.toMap(Function.identity(), WorkoutEntity::toWorkout)))
                .orElseGet(Map::of);
    }

    /** @return the closest in time when there are more, or null when this one is new */
    private static @Nullable WorkoutEntity movedTo(Workout workout, Map<WorkoutEntity, Workout> missing) {
        return missing.entrySet().stream().filter(before -> workout.isMoved(before.getValue()))
                .min(Comparator.comparing(before ->
                        Duration.between(before.getValue().startedAt(), workout.startedAt()).abs()))
                .map(Map.Entry::getKey).orElse(null);
    }

    @Transactional(readOnly = true)
    public List<ImportRecord> recentImports(UserId user) {
        return imports.findByUserIdOrderByImportedAtDesc(user.value(), Limit.of(IMPORTS_SHOWN));
    }
}
