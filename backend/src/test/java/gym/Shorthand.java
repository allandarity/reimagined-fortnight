package gym;

import gym.exercises.Exercise;
import gym.exercises.MuscleGuess;
import gym.lifts.Lift;
import gym.lifts.Session;
import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.StoredWorkout;
import gym.log.Workout;
import gym.training.Training;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shorthand for writing down training in tests. */
public final class Shorthand {

    public static final LocalDate MONDAY = LocalDate.of(2026, 12, 7);

    private Shorthand() {
    }

    public static LoggedSet set(double weightKg, int reps) {
        return new LoggedSet(SetType.NORMAL, weightKg, reps, null, null, null);
    }

    public static LoggedSet set(double weightKg, int reps, double rpe) {
        return new LoggedSet(SetType.NORMAL, weightKg, reps, null, null, rpe);
    }

    public static LoggedSet warmUp(double weightKg, int reps) {
        return new LoggedSet(SetType.WARMUP, weightKg, reps, null, null, null);
    }

    public static LoggedSet dropSet(double weightKg, int reps) {
        return new LoggedSet(SetType.DROPSET, weightKg, reps, null, null, null);
    }

    public static Session session(LoggedSet... sets) {
        return session(MONDAY, sets);
    }

    public static Session session(LocalDate date, LoggedSet... sets) {
        return new Session(UUID.randomUUID(), date.atTime(18, 0), null, List.of(sets));
    }

    public static Exercise exercise(String name) {
        return new Exercise(UUID.randomUUID(), name, MuscleGuess.forExercise(name), false, null);
    }

    public static Lift lift(Session... sessions) {
        return new Lift(exercise("Squat (Barbell)"), List.of(sessions));
    }

    public static Workout.Entry entry(String exercise, LoggedSet... sets) {
        return new Workout.Entry(exercise, null, null, List.of(sets));
    }

    public static StoredWorkout workout(LocalDate date, Workout.Entry... entries) {
        return workout("Workout", date, entries);
    }

    public static StoredWorkout workout(String title, LocalDate date, Workout.Entry... entries) {
        return new StoredWorkout(UUID.randomUUID(),
                new Workout(title, null, date.atTime(18, 0), date.atTime(19, 0), List.of(entries)));
    }

    public static Training training(StoredWorkout... workouts) {
        return training(List.of(workouts));
    }

    public static Training training(Collection<StoredWorkout> workouts) {
        Map<String, Exercise> exercises = new LinkedHashMap<>();
        workouts.stream().flatMap(stored -> stored.workout().exerciseNames().stream())
                .forEach(name -> exercises.computeIfAbsent(name, Shorthand::exercise));
        return new Training(workouts, exercises, List.of());
    }
}
