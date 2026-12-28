package gym.routines;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;

import gym.log.StoredWorkout;
import gym.log.Workout;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class RoutinesTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String PRESS = "Overhead Press (Barbell)";
    private static final String FLY = "Chest Fly (Machine)";
    private static final String SQUAT = "Squat (Barbell)";
    private static final String CURL = "Lying Leg Curl (Machine)";
    private static final String CALVES = "Seated Calf Raise";

    private static StoredWorkout session(String title, int day, String... exercises) {
        return workout(title, MONDAY.plusDays(day), Arrays.stream(exercises)
                .map(exercise -> entry(exercise, set(50, 10), set(50, 10))).toArray(Workout.Entry[]::new));
    }

    /** Push and legs in turns, three times each. */
    private static List<StoredWorkout> programme() {
        return new ArrayList<>(List.of(
                session("Push", 0, BENCH, PRESS, FLY), session("Legs", 2, SQUAT, CURL, CALVES),
                session("Push", 7, BENCH, PRESS, FLY), session("Legs", 9, SQUAT, CURL),
                session("push ", 14, BENCH, FLY), session("Legs", 16, SQUAT, CURL, CALVES)));
    }

    private static List<Routine> routines(List<StoredWorkout> workouts, SavedRoutine... saved) {
        return RoutineFinder.find(workouts, List.of(saved));
    }

    @Test
    void find_nameThatKeepsComingBack_isARoutine() {
        List<Routine> routines = routines(programme());
        assertThat(routines).extracting(Routine::name).containsExactly("Push", "Legs");
        assertThat(routines.getFirst().workouts()).hasSize(3);
        assertThat(routines.getFirst().daysBetween()).isEqualTo(7);
    }

    @Test
    void find_nameUsedTwice_isNoRoutine() {
        assertThat(routines(List.of(session("Test day", 0, BENCH), session("Test day", 7, BENCH)))).isEmpty();
    }

    @Test
    void find_defaultName_isNoRoutineHoweverOftenItComesBack() {
        assertThat(routines(Stream.of(0, 7, 14, 21)
                .map(day -> session("Morning workout \u2600\uFE0F", day, BENCH, PRESS, FLY)).toList())).isEmpty();
    }

    @Test
    void find_workoutsWithoutAName_areNoRoutine() {
        assertThat(routines(Stream.of(0, 7, 14).map(day -> session(Workout.UNTITLED, day, BENCH, PRESS, FLY)).toList()))
                .isEmpty();
    }

    @Test
    void find_workoutWithADefaultName_isRecognisedByItsExercises() {
        List<StoredWorkout> workouts = programme();
        StoredWorkout unnamed = session("Evening workout", 18, PRESS, BENCH, FLY, CURL);
        workouts.add(unnamed);
        Routine push = routines(workouts).getFirst();
        assertThat(push.workouts()).contains(unnamed);
        assertThat(push.matched()).containsExactly(unnamed.id());
    }

    @Test
    void find_nameUsedOnce_isRecognisedByItsExercises() {
        List<StoredWorkout> workouts = programme();
        StoredWorkout once = session("Push, but tired", 18, PRESS, BENCH, FLY);
        workouts.add(once);
        List<Routine> routines = routines(workouts);
        assertThat(routines).extracting(Routine::name).containsExactly("Push", "Legs");
        assertThat(routines.getFirst().matched()).containsExactly(once.id());
    }

    @Test
    void find_nameForAnythingAtAll_isNoRoutine() {
        assertThat(routines(List.of(session("Gym", 0, BENCH, PRESS), session("Gym", 2, SQUAT, CURL),
                session("Gym", 4, FLY, CALVES), session("Gym", 7, BENCH, CURL)))).isEmpty();
    }

    @Test
    void find_workoutsThatFitNowhereOrCameMonthsLater_areLeftAlone() {
        List<StoredWorkout> workouts = programme();
        workouts.add(session("Evening workout", 18, "Running", "Rowing Machine", "Plank"));
        workouts.add(session("Evening workout", 19, BENCH));
        workouts.add(session("Evening workout", 90, BENCH, PRESS, FLY));
        assertThat(routines(workouts)).allMatch(routine -> routine.matched().isEmpty());
    }

    @Test
    void find_learnedRoutine_plansWhatIsDoneAtLeastHalfOfTheTimeInTheUsualOrder() {
        List<StoredWorkout> workouts = programme();
        workouts.add(session("Push", 21, CALVES, BENCH, PRESS, FLY));
        assertThat(routines(workouts).getFirst().plan()).containsExactly(new Routine.Planned(BENCH, 2),
                new Routine.Planned(PRESS, 2), new Routine.Planned(FLY, 2));
    }

    @Test
    void find_savedPlan_replacesTheLearnedOneAndKeepsItsHistory() {
        SavedRoutine saved = SavedRoutine.named("PUSH", List.of(new Routine.Planned(BENCH, 5)));
        Routine push = routines(programme(), saved).getFirst();
        assertThat(push.saved()).isTrue();
        assertThat(push.learnable()).isTrue();
        assertThat(push.plan()).containsExactly(new Routine.Planned(BENCH, 5));
        assertThat(push.workouts()).hasSize(3);
    }

    @Test
    void find_savedPlan_findsWorkoutsThatWereNeverNamed() {
        SavedRoutine saved = SavedRoutine.named("Push", List.of(new Routine.Planned(BENCH, 3),
                new Routine.Planned(PRESS, 3), new Routine.Planned(FLY, 3)));
        List<StoredWorkout> unnamed = Stream.of(0, 7).map(day -> session("Morning workout", day, BENCH, PRESS, FLY))
                .toList();
        assertThat(routines(unnamed, saved).getFirst().workouts()).hasSize(2);
        assertThat(routines(unnamed, saved).getFirst().learnable()).isFalse();
    }

    private static String next(List<StoredWorkout> workouts) {
        return training(workouts).routines().inTurn().getFirst().routine().name();
    }

    @Test
    void inTurn_twoRoutines_startsWithTheOneDoneLongestAgo() {
        List<StoredWorkout> workouts = programme();
        assertThat(next(workouts)).isEqualTo("Push");
        workouts.add(session("Push", 21, BENCH, PRESS, FLY));
        assertThat(next(workouts)).isEqualTo("Legs");
    }
}
