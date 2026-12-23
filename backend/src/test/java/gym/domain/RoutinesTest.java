package gym.domain;

import static gym.domain.Training.MONDAY;
import static gym.domain.Training.entry;
import static gym.domain.Training.log;
import static gym.domain.Training.set;
import static gym.domain.Training.workout;
import static org.assertj.core.api.Assertions.assertThat;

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
        return Routines.in(workouts, List.of(saved));
    }

    @Test
    void aNameThatKeepsComingBackIsARoutine() {
        List<Routine> routines = routines(programme());
        assertThat(routines).extracting(Routine::name).containsExactly("Push", "Legs");
        assertThat(routines.getFirst().workouts()).hasSize(3);
        assertThat(routines.getFirst().daysBetween()).isEqualTo(7);
    }

    @Test
    void aNameUsedOnceOrTwiceIsNot() {
        assertThat(routines(List.of(session("Test day", 0, BENCH), session("Test day", 7, BENCH)))).isEmpty();
    }

    @Test
    void defaultNamesAreNoRoutineHoweverOftenTheyComeBack() {
        assertThat(routines(Stream.of(0, 7, 14, 21)
                .map(day -> session("Morning workout \u2600\uFE0F", day, BENCH, PRESS, FLY)).toList())).isEmpty();
    }

    @Test
    void aWorkoutWithADefaultNameIsRecognisedByItsExercises() {
        List<StoredWorkout> workouts = programme();
        StoredWorkout unnamed = session("Evening workout", 18, PRESS, BENCH, FLY, CURL);
        workouts.add(unnamed);
        Routine push = routines(workouts).getFirst();
        assertThat(push.workouts()).contains(unnamed);
        assertThat(push.matched()).containsExactly(unnamed.id());
    }

    @Test
    void leavesWorkoutsAloneThatFitNowhereOrCameMonthsLater() {
        List<StoredWorkout> workouts = programme();
        workouts.add(session("Evening workout", 18, "Running", "Rowing Machine", "Plank"));
        workouts.add(session("Evening workout", 19, BENCH));
        workouts.add(session("Evening workout", 90, BENCH, PRESS, FLY));
        assertThat(routines(workouts)).allMatch(routine -> routine.matched().isEmpty());
    }

    @Test
    void plansWhatIsDoneAtLeastHalfOfTheTimeInTheUsualOrder() {
        List<StoredWorkout> workouts = programme();
        workouts.add(session("Push", 21, CALVES, BENCH, PRESS, FLY));
        assertThat(routines(workouts).getFirst().plan()).containsExactly(new Routine.Planned(BENCH, 2),
                new Routine.Planned(PRESS, 2), new Routine.Planned(FLY, 2));
    }

    @Test
    void aSavedPlanReplacesTheLearnedOneAndKeepsItsHistory() {
        SavedRoutine saved = SavedRoutine.named("PUSH", List.of(new Routine.Planned(BENCH, 5)));
        Routine push = routines(programme(), saved).getFirst();
        assertThat(push.saved()).isTrue();
        assertThat(push.learnable()).isTrue();
        assertThat(push.plan()).containsExactly(new Routine.Planned(BENCH, 5));
        assertThat(push.workouts()).hasSize(3);
    }

    @Test
    void aSavedPlanFindsWorkoutsThatWereNeverNamed() {
        SavedRoutine saved = SavedRoutine.named("Push", List.of(new Routine.Planned(BENCH, 3),
                new Routine.Planned(PRESS, 3), new Routine.Planned(FLY, 3)));
        List<StoredWorkout> unnamed = Stream.of(0, 7).map(day -> session("Morning workout", day, BENCH, PRESS, FLY))
                .toList();
        assertThat(routines(unnamed, saved).getFirst().workouts()).hasSize(2);
        assertThat(routines(unnamed, saved).getFirst().learnable()).isFalse();
    }

    @Test
    void theOneDoneLongestAgoIsNext() {
        List<StoredWorkout> workouts = programme();
        assertThat(log(workouts.toArray(StoredWorkout[]::new)).nextRoutine()).map(Routine::name).contains("Push");
        workouts.add(session("Push", 21, BENCH, PRESS, FLY));
        assertThat(log(workouts.toArray(StoredWorkout[]::new)).nextRoutine()).map(Routine::name).contains("Legs");
    }

    @Test
    void weeksCountSetsByDayRepsAndEffort() {
        TrainingLog log = log(workout(MONDAY, entry(BENCH, set(80, 5, 9), set(80, 8, 10))),
                workout(MONDAY.plusDays(7), entry(BENCH, set(80, 5, 8))),
                workout(MONDAY.plusDays(9), entry(BENCH, set(60, 12), set(60, 20))));
        WeekReport week = log.week(Week.of(MONDAY.plusDays(7)));
        assertThat(week.days()).extracting(WeekReport.Day::setsSoFar).containsExactly(1, 1, 3, 3, 3, 3, 3);
        assertThat(week.days()).extracting(WeekReport.Day::typicalSetsSoFar).containsOnly(2.0);
        assertThat(week.repZones()).extracting(SetBucket::sets).containsExactly(1, 0, 1, 1);
        assertThat(week.repZones()).extracting(SetBucket::typicalSets).containsExactly(1.0, 1.0, 0.0, 0.0);
        assertThat(week.effort()).extracting(SetBucket::sets).containsExactly(0, 1, 0, 0);
        assertThat(week.workouts()).hasSize(2);
    }
}
