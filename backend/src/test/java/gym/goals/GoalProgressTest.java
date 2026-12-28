package gym.goals;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.lift;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;

import gym.bodyweight.BodyWeight;
import gym.bodyweight.BodyWeightTrend;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class GoalProgressTest {

    private static Goal squat(double weightKg, int reps, LocalDate startsOn) {
        return new Goal(UUID.randomUUID(), UUID.randomUUID(), weightKg, reps, 3, startsOn);
    }

    @Test
    void of_liftTrainedBeforeTheGoal_startsWhereItWasOnTheFirstDay() {
        var lift = lift(session(MONDAY.minusWeeks(2), set(100, 1)), session(MONDAY, set(105, 1)),
                session(MONDAY.plusWeeks(1), set(110, 1)));
        var progress = GoalProgress.of(squat(100, 6, MONDAY.minusDays(1)), lift);
        assertThat(progress.targetKg()).isEqualTo(120);
        assertThat(progress.startKg()).isEqualTo(100);
        assertThat(progress.currentKg()).isEqualTo(110);
        // Nothing is older than this, so the first session has to do
        assertThat(GoalProgress.of(squat(100, 6, MONDAY.minusYears(1)), lift).startKg()).isEqualTo(100);
    }

    @Test
    void of_estimateReachesTheGoal_isNotReachedUntilTheWeightIsLifted() {
        var before = session(MONDAY.minusWeeks(1), set(100, 5));
        var estimate = session(MONDAY, set(90, 12), warmUp(100, 5), set(100, 4));
        assertThat(GoalProgress.of(squat(100, 5, MONDAY), lift(before, estimate)).reachedOn()).isNull();
        var heavier = session(MONDAY.plusWeeks(1), set(102.5, 6));
        assertThat(GoalProgress.of(squat(100, 5, MONDAY), lift(before, estimate, heavier)).reachedOn())
                .isEqualTo(MONDAY.plusWeeks(1));
    }

    @Test
    void of_bodyWeightGoal_canGoUpOrDown() {
        var trend = BodyWeightTrend.of(List.of(new BodyWeight(MONDAY, 80), new BodyWeight(MONDAY.plusDays(60), 75)));
        assertThat(GoalProgress.of(new Goal(UUID.randomUUID(), null, 76, null, 3, MONDAY), trend).reachedOn())
                .isEqualTo(MONDAY.plusDays(60));
        assertThat(GoalProgress.of(new Goal(UUID.randomUUID(), null, 81, null, 3, MONDAY), trend).reachedOn()).isNull();
    }
}
