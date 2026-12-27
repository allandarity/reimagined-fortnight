package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.dropSet;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static org.assertj.core.api.Assertions.assertThat;

import gym.exercises.RepRange;
import gym.lifts.NextTarget.Reason;
import gym.log.LoggedSet;
import gym.log.SetType;
import java.util.List;
import org.junit.jupiter.api.Test;

class NextTargetTest {

    private static final RepRange EIGHT_TO_TWELVE = new RepRange(8, 12);

    private static NextTarget after(Session... sessions) {
        return NextTarget.after(List.of(sessions), EIGHT_TO_TWELVE);
    }

    @Test
    void addsARepToEverySetThatIsNotAtTheTop() {
        NextTarget target = after(session(set(60, 12), set(60, 10), set(60, 9)));
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(target.weightKg()).isEqualTo(60);
        assertThat(target.reps()).containsExactly(12, 11, 10);
    }

    @Test
    void addsWeightOnceEverySetReachesTheTop() {
        NextTarget target = after(session(set(60, 12), set(60, 12), set(60, 13)));
        assertThat(target.reason()).isEqualTo(Reason.TOP_OF_RANGE);
        assertThat(target.weightKg()).isEqualTo(62.5);
        assertThat(target.reps()).containsExactly(11, 11, 11);
    }

    @Test
    void afterAddingWeightTheTargetIsNoStepDown() {
        Session last = session(set(60, 12), set(60, 12));
        NextTarget target = after(last);
        Session next = session(target.reps().stream().map(reps -> set(target.weightKg(), reps))
                .toArray(LoggedSet[]::new));
        assertThat(next.e1rmKg()).isGreaterThanOrEqualTo(last.e1rmKg());
    }

    @Test
    void prefersAWeightThatWasUsedBeforeOverAComputedOne() {
        NextTarget target = after(session(set(54, 8)), session(set(47, 12)), session(set(51.5, 12)));
        assertThat(target.weightKg()).isEqualTo(54);
    }

    @Test
    void addsWeightWhenThereWasPlentyLeft() {
        NextTarget target = after(session(set(60, 10, 7), set(60, 10, 7)));
        assertThat(target.reason()).isEqualTo(Reason.FELT_EASY);
        assertThat(target.weightKg()).isEqualTo(62.5);
    }

    @Test
    void buildsOnTheHeaviestWeightWithinTheRange() {
        NextTarget target = after(session(set(60, 5), set(45, 12), set(45, 11)));
        assertThat(target.weightKg()).isEqualTo(45);
        assertThat(target.reps()).containsExactly(12, 12);
        assertThat(target.lastSets()).hasSize(2);
    }

    @Test
    void aNearMissCountsMoreThanALightSetAfterwards() {
        NextTarget target = after(session(set(100, 10), set(125, 7), set(80, 15)));
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(target.weightKg()).isEqualTo(125);
        assertThat(target.reps()).containsExactly(8);
    }

    @Test
    void neverAsksForFewerRepsThanLastTime() {
        assertThat(after(session(set(60, 14), set(60, 11))).reps()).containsExactly(14, 12);
    }

    @Test
    void staysAtAWeightThatIsStillTooHeavy() {
        NextTarget target = after(session(set(80, 5), set(80, 4)));
        assertThat(target.reason()).isEqualTo(Reason.TOO_HEAVY);
        assertThat(target.weightKg()).isEqualTo(80);
        assertThat(target.reps()).containsExactly(8, 8);
    }

    @Test
    void alwaysAddsSomethingToALightWeight() {
        assertThat(after(session(set(5, 12))).weightKg()).isEqualTo(6.25);
        assertThat(after(session(set(20, 12))).weightKg()).isEqualTo(22.5);
    }

    @Test
    void derivesTheRangeFromRecentSets() {
        assertThat(NextTarget.after(List.of(session(set(100, 5), set(100, 4))), null).range())
                .isEqualTo(new RepRange(3, 5));
        assertThat(NextTarget.after(List.of(session(set(100, 18), set(100, 16))), null).range())
                .isEqualTo(new RepRange(12, 20));
    }

    @Test
    void dropSetsDoNotCountTowardsTheRange() {
        Session session = session(set(39, 12), set(39, 10), dropSet(25, 5), dropSet(20, 5), dropSet(15, 5));
        assertThat(NextTarget.after(List.of(session), null).range()).isEqualTo(EIGHT_TO_TWELVE);
    }

    @Test
    void oneLightDayDoesNotSetTheLiftBack() {
        Session usual = session(MONDAY.plusDays(4), set(70, 8), set(70, 8));
        NextTarget target = after(session(set(70, 8)), usual, session(MONDAY.plusDays(8), set(45, 12)));
        assertThat(target.skippedLightDay()).isTrue();
        assertThat(target.basedOn()).isEqualTo(usual.date());
        assertThat(target.weightKg()).isEqualTo(70);
        assertThat(target.reps()).containsExactly(9, 9);
    }

    @Test
    void twoLightDaysInARowAreTheNewNormal() {
        NextTarget target = after(session(set(70, 8)), session(MONDAY.plusDays(4), set(45, 11)),
                session(MONDAY.plusDays(8), set(45, 11)));
        assertThat(target.skippedLightDay()).isFalse();
        assertThat(target.weightKg()).isEqualTo(45);
    }

    @Test
    void startsLowAgainAfterALongBreak() {
        NextTarget target = after(session(set(70, 8)), session(MONDAY.plusDays(4), set(70, 8)),
                session(MONDAY.plusWeeks(12), set(45, 11)));
        assertThat(target.skippedLightDay()).isFalse();
        assertThat(target.weightKg()).isEqualTo(45);
    }

    @Test
    void hasNothingToSayAboutExercisesWithoutWeight() {
        assertThat(after(session(new LoggedSet(SetType.NORMAL, null, null, 2.0, 600, null)))).isNull();
    }
}
