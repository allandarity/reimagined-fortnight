package gym.tips;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;

import gym.lifts.LiftVolume;
import gym.log.LoggedSet;
import gym.log.Workout;
import gym.routines.WeekPlan;
import gym.tips.LiftAdvice.Action;
import gym.training.Training;
import java.util.Collections;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class TipsTest {

    private static final String BENCH = "Bench Press (Barbell)";

    private static LoggedSet[] sets(int count, double weightKg, double rpe) {
        return Collections.nCopies(count, set(weightKg, 10, rpe)).toArray(LoggedSet[]::new);
    }

    /** The same workout eight times, so every lift in it holds without a new best. */
    private static Training everyDays(int days, Workout.Entry... entries) {
        return training(IntStream.range(0, 8)
                .mapToObj(i -> workout("Push", MONDAY.plusDays((long) i * days), entries)).toList());
    }

    private static Action adviceFor(Training training, String exercise) {
        LiftAdvice advice = training.tips().about(training.lifts().named(exercise));
        return advice == null ? null : advice.action();
    }

    @Test
    void aLiftThatClimbsNeedsNoAdvice() {
        Training training = training(IntStream.range(0, 8)
                .mapToObj(i -> workout(MONDAY.plusDays(i * 7L), entry(BENCH, set(60 + i * 2.5, 10)))).toList());
        assertThat(adviceFor(training, BENCH)).isNull();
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
        Training training = training(IntStream.range(0, 16).mapToObj(i -> workout("Push", MONDAY.plusDays(i * 4L),
                entry(BENCH, sets(i < 8 ? 8 : 6, 60, 8)))).toList());
        LiftAdvice advice = training.tips().about(training.lifts().named(BENCH));
        assertThat(advice.action()).isEqualTo(Action.RESTORE_VOLUME);
        // Seven sessions of six sets against seven, of which the first ones had eight
        assertThat(advice.volume().recent()).isEqualTo(new LiftVolume.Block(6300, 10.5, 105));
        assertThat(advice.volume().changePercent()).isNegative();
    }

    @Test
    void aLiftThatJustGotMoreVolumeGetsTimeBeforeItGetsMore() {
        Training training = training(IntStream.range(0, 16).mapToObj(i -> workout("Push", MONDAY.plusDays(i * 4L),
                entry(BENCH, sets(i < 8 ? 3 : 5, 60, 8)))).toList());
        assertThat(adviceFor(training, BENCH)).isEqualTo(Action.HOLD_VOLUME);
    }

    @Test
    void thePlanAddsNoSetsToALiftThatShouldNotGetMore() {
        // From one set to two a week is far below ten, but it already doubled
        Training training = training(IntStream.range(0, 10).mapToObj(i -> workout("Push", MONDAY.plusWeeks(i),
                entry(BENCH, sets(i < 6 ? 1 : 2, 60, 8)))).toList());
        assertThat(adviceFor(training, BENCH)).isEqualTo(Action.HOLD_VOLUME);
        List<WeekPlan.PlannedLift> planned = training.nextWeek(MONDAY.plusWeeks(9)).workouts().stream()
                .flatMap(workout -> workout.lifts().stream()).toList();
        assertThat(planned).isNotEmpty().allMatch(lift -> lift.sets() == lift.usualSets());
    }

    @Test
    void smallMusclesAreNotToldToDoMoreSets() {
        String adduction = "Hip Adduction (Machine)";
        assertThat(adviceFor(everyDays(7, entry(adduction, sets(2, 60, 8))), adduction)).isEqualTo(Action.CHANGE_REPS);
    }
}
