package gym.domain;

import static gym.domain.Training.MONDAY;
import static gym.domain.Training.entry;
import static gym.domain.Training.log;
import static gym.domain.Training.set;
import static gym.domain.Training.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.assertj.core.api.Assertions.within;

import gym.domain.LiftAdvice.Action;
import gym.domain.WeekPlan.PlannedLift;
import gym.domain.WeekPlan.PlannedMuscle;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** What the app says could be better: stuck lifts, sets per muscle and next week. */
class ImprovementTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String SQUAT = "Squat (Barbell)";
    private static final String CALVES = "Seated Calf Raise";

    private static LoggedSet[] sets(int count, double weightKg, double rpe) {
        return Collections.nCopies(count, set(weightKg, 10, rpe)).toArray(LoggedSet[]::new);
    }

    /** The same workout eight times, so every lift in it holds without a new best. */
    private static TrainingLog everyDays(int days, Workout.Entry... entries) {
        return log(IntStream.range(0, 8).mapToObj(i -> workout("Push", MONDAY.plusDays((long) i * days), entries))
                .toArray(StoredWorkout[]::new));
    }

    private static Action adviceFor(TrainingLog log, String exercise) {
        LiftAdvice advice = log.advice(log.lifts().stream().filter(lift -> lift.exercise().name().equals(exercise))
                .findFirst().orElseThrow());
        return advice == null ? null : advice.action();
    }

    @Test
    void aLiftThatClimbsNeedsNoAdvice() {
        TrainingLog log = log(IntStream.range(0, 8)
                .mapToObj(i -> workout(MONDAY.plusDays(i * 7L), entry(BENCH, set(60 + i * 2.5, 10))))
                .toArray(StoredWorkout[]::new));
        assertThat(adviceFor(log, BENCH)).isNull();
    }

    @Test
    void picksTheFirstReasonThatAppliesToAStuckLift() {
        Workout.Entry[] late = Stream.concat(
                IntStream.range(0, 4).mapToObj(i -> entry("Exercise " + i, sets(1, 20, 8))),
                Stream.of(entry(BENCH, sets(6, 60, 8)))).toArray(Workout.Entry[]::new);
        assertThat(adviceFor(everyDays(12, entry(BENCH, sets(3, 60, 8))), BENCH)).isEqualTo(Action.TRAIN_MORE_OFTEN);
        assertThat(adviceFor(everyDays(7, entry(BENCH, sets(3, 60, 8))), BENCH)).isEqualTo(Action.ADD_SETS);
        assertThat(adviceFor(everyDays(3, late), BENCH)).isEqualTo(Action.DO_EARLIER);
        assertThat(adviceFor(everyDays(3, entry(BENCH, sets(6, 60, 10))), BENCH)).isEqualTo(Action.LEAVE_A_REP);
        assertThat(adviceFor(everyDays(3, entry(BENCH, sets(6, 60, 8))), BENCH)).isEqualTo(Action.CHANGE_REPS);
    }

    @Test
    void smallMusclesAreNotToldToDoMoreSets() {
        String adduction = "Hip Adduction (Machine)";
        assertThat(adviceFor(everyDays(7, entry(adduction, sets(2, 60, 8))), adduction)).isEqualTo(Action.CHANGE_REPS);
    }

    @Test
    void comparesTheLastFourWeeksOfAMuscleWithTheTimeBefore() {
        List<StoredWorkout> workouts = new ArrayList<>();
        IntStream.range(0, 8).forEach(week -> workouts.add(
                workout(MONDAY.plusWeeks(week), entry(BENCH, sets(week < 4 ? 4 : 8, 60, 8)))));
        WeekReport.MuscleHistory history = log(workouts.toArray(StoredWorkout[]::new)).muscleHistory(8);
        WeekReport.TrainedMuscle chest = history.muscles().stream()
                .filter(row -> row.muscle() == MuscleGroup.CHEST).findFirst().orElseThrow();
        assertThat(chest.recentSets()).isEqualTo(8);
        // The last four weeks start the day after the fourth workout, 22 days in
        assertThat(chest.earlierSets()).isCloseTo(16 / (22 / 7.0), within(0.001));
        assertThat(chest.exercises()).extracting(each -> each.lift().exercise().name()).containsExactly(BENCH);
        assertThat(history.muscles()).extracting(WeekReport.TrainedMuscle::muscle).contains(MuscleGroup.CALVES);
    }

    /** Push on Mondays and legs on Thursdays, for four weeks. */
    private static TrainingLog twoRoutines(int benchSets, int calfSets) {
        return log(IntStream.range(0, 4).boxed().flatMap(week -> Stream.of(
                workout("Push", MONDAY.plusWeeks(week), entry(BENCH, sets(benchSets, 60, 8))),
                workout("Legs", MONDAY.plusWeeks(week).plusDays(3), entry(SQUAT, sets(4, 80, 8)),
                        entry(CALVES, sets(calfSets, 40, 8))))).toArray(StoredWorkout[]::new));
    }

    private static List<PlannedLift> lifts(WeekPlan plan) {
        return plan.workouts().stream().flatMap(workout -> workout.lifts().stream()).toList();
    }

    @Test
    void nextWeekHasTheUsualWorkoutsOnTheUsualDaysInTurn() {
        WeekPlan plan = twoRoutines(4, 3).planWeekAfter(MONDAY.plusWeeks(3).plusDays(4));
        assertThat(plan.week().start()).isEqualTo(MONDAY.plusWeeks(4));
        assertThat(plan.workouts()).extracting(workout -> workout.routine().name()).containsExactly("Push", "Legs");
        assertThat(plan.workouts()).extracting(WeekPlan.PlannedWorkout::date)
                .containsExactly(MONDAY.plusWeeks(4), MONDAY.plusWeeks(4).plusDays(3));
    }

    @Test
    void addsASetWhereAMuscleFallsShort() {
        WeekPlan plan = twoRoutines(12, 3).planWeekAfter(MONDAY.plusWeeks(3));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(CALVES))
                .extracting(PlannedLift::usualSets, PlannedLift::sets).containsExactly(tuple(3, 4));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(BENCH))
                .allMatch(lift -> lift.sets() == lift.usualSets());
        assertThat(plan.muscles()).filteredOn(row -> row.muscle() == MuscleGroup.CALVES)
                .containsExactly(new PlannedMuscle(MuscleGroup.CALVES, 4, 3));
    }

    @Test
    void takesASetAwayWhereAMuscleGetsMoreThanItCanUse() {
        WeekPlan plan = twoRoutines(22, 3).planWeekAfter(MONDAY.plusWeeks(3));
        assertThat(lifts(plan)).filteredOn(lift -> lift.exercise().name().equals(BENCH))
                .allMatch(lift -> lift.sets() == 21);
    }

    @Test
    void restsBetweenWorkoutsWhenTheDaysAreEquallyUsual() {
        assertThat(WeekPlanner.usualDays(3, new int[] {1, 1, 1, 1, 1, 1, 1})).containsExactly(0, 2, 4);
        assertThat(WeekPlanner.usualDays(2, new int[] {5, 4, 0, 1, 0, 0, 0})).containsExactly(0, 1);
    }

    @Test
    void thereIsNoPlanWithoutRoutines() {
        assertThat(log().planWeekAfter(MONDAY).workouts()).isEmpty();
        assertThat(log(workout(MONDAY, entry(BENCH, set(60, 10)))).planWeekAfter(MONDAY).workouts()).isEmpty();
    }
}
