package gym.routines;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import gym.exercises.MuscleGroup;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.routines.WeekPlan.PlannedLift;
import gym.routines.WeekPlan.PlannedMuscle;
import gym.training.Training;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class WeekPlannerTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String SQUAT = "Squat (Barbell)";
    private static final String CALVES = "Seated Calf Raise";

    private static LoggedSet[] sets(int count, double weightKg) {
        return Collections.nCopies(count, set(weightKg, 10, 8)).toArray(LoggedSet[]::new);
    }

    /** Push on Mondays and legs on Thursdays, for four weeks. */
    private static List<StoredWorkout> pushAndLegs(int benchSets, int calfSets) {
        return IntStream.range(0, 4).boxed().flatMap(week -> Stream.of(
                workout("Push", MONDAY.plusWeeks(week), entry(BENCH, sets(benchSets, 60))),
                workout("Legs", MONDAY.plusWeeks(week).plusDays(3), entry(SQUAT, sets(4, 80)),
                        entry(CALVES, sets(calfSets, 40))))).toList();
    }

    private static Training twoRoutines(int benchSets, int calfSets) {
        return training(pushAndLegs(benchSets, calfSets));
    }

    private static List<PlannedLift> lifts(WeekPlan plan) {
        return plan.workouts().stream().flatMap(workout -> workout.lifts().stream()).toList();
    }

    @Test
    void nextWeek_twoRoutines_plansThemOnTheUsualDaysInTurn() {
        WeekPlan plan = twoRoutines(4, 3).nextWeek(MONDAY.plusWeeks(3).plusDays(4));
        assertThat(plan.week().start()).isEqualTo(MONDAY.plusWeeks(4));
        assertThat(plan.workouts()).extracting(workout -> workout.routine().name()).containsExactly("Push", "Legs");
        assertThat(plan.workouts()).extracting(WeekPlan.PlannedWorkout::date)
                .containsExactly(MONDAY.plusWeeks(4), MONDAY.plusWeeks(4).plusDays(3));
    }

    @Test
    void nextWeek_weekThatFellShort_isNotMadeUpForAtTheEnd() {
        Training withoutLegs = training(pushAndLegs(4, 3).subList(0, 7));
        // On Thursday legs can still come. After that they are what next week starts with
        assertThat(withoutLegs.nextWeek(MONDAY.plusWeeks(3).plusDays(3)).workouts())
                .extracting(workout -> workout.routine().name()).containsExactly("Push", "Legs");
        assertThat(withoutLegs.nextWeek(MONDAY.plusWeeks(3).plusDays(4)).workouts())
                .extracting(workout -> workout.routine().name()).containsExactly("Legs", "Push");
    }

    @Test
    void nextWeek_routineThatComesBackInTheWeek_isPlannedOnce() {
        WeekPlan plan = training(IntStream.range(0, 12).mapToObj(i -> workout("Full body", MONDAY.plusDays(i * 7L / 2),
                entry(BENCH, sets(6, 60)), entry(CALVES, sets(3, 40)))).toList()).nextWeek(MONDAY.plusDays(39));
        assertThat(plan.workouts()).hasSize(2);
        assertThat(plan.workouts().get(0).lifts()).isEqualTo(plan.workouts().get(1).lifts());
        assertThat(plan.muscles()).contains(new PlannedMuscle(MuscleGroup.CALVES, 8, 6));
    }

    @Test
    void nextWeek_muscleFallsShort_addsASet() {
        WeekPlan plan = twoRoutines(12, 3).nextWeek(MONDAY.plusWeeks(3));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(CALVES))
                .extracting(PlannedLift::usualSets, PlannedLift::sets).containsExactly(tuple(3, 4));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(BENCH))
                .allMatch(lift -> lift.sets() == lift.usualSets());
        assertThat(plan.muscles()).filteredOn(row -> row.muscle() == MuscleGroup.CALVES)
                .containsExactly(new PlannedMuscle(MuscleGroup.CALVES, 4, 3));
    }

    @Test
    void nextWeek_severalMusclesFallShort_addsNoMoreThanTwoSetsToAWorkout() {
        WeekPlan plan = training(IntStream.range(0, 4).boxed().flatMap(week -> Stream.of(
                workout("Push", MONDAY.plusWeeks(week), entry(BENCH, sets(15, 60))),
                workout("Legs", MONDAY.plusWeeks(week).plusDays(3), entry(SQUAT, sets(12, 80)),
                        entry(CALVES, sets(3, 40)), entry("Lying Leg Curl (Machine)", sets(3, 40)),
                        entry("Hanging Knee Raise", sets(3, 5))))).toList()).nextWeek(MONDAY.plusWeeks(3));
        assertThat(lifts(plan)).extracting(lift -> lift.sets() - lift.usualSets()).containsOnly(0, 1)
                .filteredOn(added -> added == 1).as("of three muscles that fall short").hasSize(2);
    }

    @Test
    void nextWeek_exerciseAlreadyHasFiveSets_addsNothing() {
        assertThat(lifts(twoRoutines(12, 5).nextWeek(MONDAY.plusWeeks(3))))
                .filteredOn(lift -> lift.exercise().name().equals(CALVES)).allMatch(lift -> lift.sets() == 5);
    }

    @Test
    void nextWeek_muscleGetsMoreThanItCanUse_takesASetAway() {
        WeekPlan plan = twoRoutines(22, 3).nextWeek(MONDAY.plusWeeks(3));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(BENCH))
                .allMatch(lift -> lift.sets() == 21);
    }

    @Test
    void usualDays_equallyUsualDays_restsInBetween() {
        assertThat(WeekPlanner.usualDays(3, new int[] {1, 1, 1, 1, 1, 1, 1})).containsExactly(0, 2, 4);
        assertThat(WeekPlanner.usualDays(2, new int[] {5, 4, 0, 1, 0, 0, 0})).containsExactly(0, 1);
    }

    @Test
    void nextWeek_moreRoutinesThanDays_plansOneADay() {
        SavedRoutine[] eight = IntStream.range(0, 8).mapToObj(number -> SavedRoutine.named("Routine " + number,
                List.of(new Routine.Planned(BENCH, 3)))).toArray(SavedRoutine[]::new);
        assertThat(training(List.of(workout(MONDAY, entry(BENCH, set(60, 10)))), eight).nextWeek(MONDAY).workouts())
                .extracting(WeekPlan.PlannedWorkout::date).doesNotHaveDuplicates().hasSize(7);
    }

    @Test
    void nextWeek_noRoutines_plansNothing() {
        assertThat(training().nextWeek(MONDAY).workouts()).isEmpty();
        assertThat(training(workout(MONDAY, entry(BENCH, set(60, 10)))).nextWeek(MONDAY).workouts()).isEmpty();
    }
}
