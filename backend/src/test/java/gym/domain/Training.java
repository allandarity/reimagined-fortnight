package gym.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shorthand for writing down training in tests. */
final class Training {

    static final LocalDate MONDAY = LocalDate.of(2026, 12, 7);

    private Training() {
    }

    static LoggedSet set(double weightKg, int reps) {
        return new LoggedSet(SetType.NORMAL, weightKg, reps, null, null, null);
    }

    static LoggedSet set(double weightKg, int reps, double rpe) {
        return new LoggedSet(SetType.NORMAL, weightKg, reps, null, null, rpe);
    }

    static LoggedSet warmUp(double weightKg, int reps) {
        return new LoggedSet(SetType.WARMUP, weightKg, reps, null, null, null);
    }

    static LoggedSet dropSet(double weightKg, int reps) {
        return new LoggedSet(SetType.DROPSET, weightKg, reps, null, null, null);
    }

    static Session session(LoggedSet... sets) {
        return session(MONDAY, sets);
    }

    static Session session(LocalDate date, LoggedSet... sets) {
        return new Session(UUID.randomUUID(), date.atTime(18, 0), null, List.of(sets));
    }

    static Exercise exercise(String name) {
        return new Exercise(UUID.randomUUID(), name, MuscleGuess.forExercise(name), false, null);
    }

    static Lift lift(Session... sessions) {
        return new Lift(exercise("Squat (Barbell)"), List.of(sessions));
    }

    static Workout.Entry entry(String exercise, LoggedSet... sets) {
        return new Workout.Entry(exercise, null, null, List.of(sets));
    }

    static StoredWorkout workout(LocalDate date, Workout.Entry... entries) {
        return workout("Workout", date, entries);
    }

    static StoredWorkout workout(String title, LocalDate date, Workout.Entry... entries) {
        return new StoredWorkout(UUID.randomUUID(),
                new Workout(title, null, date.atTime(18, 0), date.atTime(19, 0), List.of(entries)));
    }

    static TrainingLog log(StoredWorkout... workouts) {
        Map<String, Exercise> exercises = new LinkedHashMap<>();
        Arrays.stream(workouts).flatMap(stored -> stored.workout().entries().stream())
                .forEach(entry -> exercises.computeIfAbsent(entry.exerciseName(), Training::exercise));
        return new TrainingLog(new ArrayList<>(List.of(workouts)), exercises, List.of());
    }
}
