package gym.domain;

import static gym.domain.Training.MONDAY;
import static gym.domain.Training.dropSet;
import static gym.domain.Training.entry;
import static gym.domain.Training.log;
import static gym.domain.Training.session;
import static gym.domain.Training.set;
import static gym.domain.Training.warmUp;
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
        LoggedSet[] fading = {set(60, 12, 9), set(60, 8, 9), set(60, 7, 9), set(60, 7, 9), set(60, 6, 9)};
        assertThat(adviceFor(everyDays(12, entry(BENCH, sets(3, 60, 8))), BENCH)).isEqualTo(Action.TRAIN_MORE_OFTEN);
        assertThat(adviceFor(everyDays(7, entry(BENCH, sets(3, 60, 10))), BENCH)).isEqualTo(Action.PUSH_FIRST_SET);
        assertThat(adviceFor(everyDays(7, entry(BENCH, sets(3, 60, 8))), BENCH)).isEqualTo(Action.ADD_SETS);
        assertThat(adviceFor(everyDays(3, entry(BENCH, fading)), BENCH)).isEqualTo(Action.REST_LONGER);
        assertThat(adviceFor(everyDays(3, entry(BENCH, sets(6, 60, 8))), BENCH)).isEqualTo(Action.CHANGE_REPS);
    }

    @Test
    void aLiftThatLostVolumeGetsItBackFirst() {
        TrainingLog log = log(IntStream.range(0, 16).mapToObj(i -> workout("Push", MONDAY.plusDays(i * 4L),
                entry(BENCH, sets(i < 8 ? 8 : 6, 60, 8)))).toArray(StoredWorkout[]::new));
        LiftAdvice advice = log.advice(log.lifts().getFirst());
        assertThat(advice.action()).isEqualTo(Action.RESTORE_VOLUME);
        // Seven sessions of six sets against seven, of which the first ones had eight
        assertThat(advice.volume().recent()).isEqualTo(new LiftVolume.Block(6300, 10.5, 105));
        assertThat(advice.volume().changePercent()).isNegative();
    }

    @Test
    void aLiftThatJustGotMoreVolumeGetsTimeBeforeItGetsMore() {
        TrainingLog log = log(IntStream.range(0, 16).mapToObj(i -> workout("Push", MONDAY.plusDays(i * 4L),
                entry(BENCH, sets(i < 8 ? 3 : 5, 60, 8)))).toArray(StoredWorkout[]::new));
        assertThat(adviceFor(log, BENCH)).isEqualTo(Action.HOLD_VOLUME);
    }

    @Test
    void thePlanAddsNoSetsToALiftThatShouldNotGetMore() {
        // From one set to two a week is far below ten, but it already doubled
        TrainingLog log = log(IntStream.range(0, 10).mapToObj(i -> workout("Push", MONDAY.plusWeeks(i),
                entry(BENCH, sets(i < 6 ? 1 : 2, 60, 8)))).toArray(StoredWorkout[]::new));
        assertThat(adviceFor(log, BENCH)).isEqualTo(Action.HOLD_VOLUME);
        assertThat(lifts(log.planWeekAfter(MONDAY.plusWeeks(9)))).allMatch(lift -> lift.sets() == lift.usualSets());
    }

    private static List<Integer> spare(LoggedSet... sets) {
        return IntStream.range(0, sets.length).mapToObj(index -> SpareReps.in(List.of(sets), index)).toList();
    }

    @Test
    void aTenThatTheNextSetMatchesHadARepLeft() {
        assertThat(spare(set(60, 8, 10), set(60, 8, 10))).containsExactly(1, null);
        assertThat(spare(set(60, 8, 10), set(60, 9, 10), set(60, 7, 10))).containsExactly(2, 0, null);
        assertThat(spare(set(60, 8, 10), set(60, 6, 10))).containsExactly(0, null);
    }

    @Test
    void saysNothingAboutSetsThatCannotBeCompared() {
        assertThat(spare(set(60, 8, 9), set(60, 8, 9))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(50, 12, 10))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(70, 4, 10))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(70, 8, 10))).containsExactly(1, null);
        assertThat(spare(set(60, 8, 10), dropSet(60, 8))).containsOnlyNulls();
        assertThat(spare(warmUp(60, 8), set(60, 8))).containsOnlyNulls();
    }

    @Test
    void noticesAnAllOutSetFarBelowTheSessionsBefore() {
        Session[] sessions = Stream.concat(
                IntStream.range(0, 3).mapToObj(i -> session(MONDAY.plusDays(i), set(60, 10, 9))),
                Stream.of(session(MONDAY.plusDays(4), set(60, 7, 10), set(60, 5, 10)))).toArray(Session[]::new);
        Lift lift = Training.lift(sessions);
        assertThat(lift.checkedSets(sessions[3])).extracting(Lift.CheckedSet::expectedReps).containsExactly(10, null);
        assertThat(lift.checkedSets(sessions[2])).extracting(Lift.CheckedSet::expectedReps).containsOnlyNulls();
    }

    @Test
    void aRoutineThatComesBackInTheWeekIsPlannedOnce() {
        TrainingLog log = log(IntStream.range(0, 12).mapToObj(i -> workout("Full body", MONDAY.plusDays(i * 7L / 2),
                entry(BENCH, sets(6, 60, 8)), entry(CALVES, sets(3, 40, 8)))).toArray(StoredWorkout[]::new));
        WeekPlan plan = log.planWeekAfter(MONDAY.plusDays(39));
        assertThat(plan.workouts()).hasSize(2);
        assertThat(plan.workouts().get(0).lifts()).isEqualTo(plan.workouts().get(1).lifts());
        assertThat(plan.muscles()).contains(new PlannedMuscle(MuscleGroup.CALVES, 8, 6));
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
