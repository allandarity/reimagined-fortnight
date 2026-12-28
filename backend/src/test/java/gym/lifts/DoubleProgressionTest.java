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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class DoubleProgressionTest {

    private static final RepRange EIGHT_TO_TWELVE = new RepRange(8, 12);

    private static NextTarget after(Session... sessions) {
        return DoubleProgression.nextTarget(List.of(sessions), EIGHT_TO_TWELVE);
    }

    /** The same sets, once in every session. */
    private static NextTarget afterSessionsOf(double weightKg, int... reps) {
        return after(IntStream.range(0, reps.length)
                .mapToObj(i -> session(MONDAY.plusDays(4L * i), set(weightKg, reps[i]))).toArray(Session[]::new));
    }

    @Test
    void nextTarget_laterSetsKeepUp_asksForOneRepMoreOnTheFirst() {
        NextTarget target = after(session(set(60, 10), set(60, 9), set(60, 8)));
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(target.weightKg()).isEqualTo(60);
        assertThat(target.reps()).containsExactly(11, 9, 8);
    }

    @Test
    void nextTarget_aSetFellBehind_asksForOneRepMoreOnThatSet() {
        assertThat(after(session(set(60, 10), set(60, 7))).reps()).containsExactly(10, 8);
        assertThat(after(session(set(60, 11), set(60, 9), set(60, 6))).reps()).containsExactly(11, 9, 7);
        assertThat(after(session(set(60, 10), set(60, 8), set(60, 6))).reps()).containsExactly(10, 9, 6);
    }

    @Test
    void nextTarget_laterSetBeatTheFirst_firstSetHasToMatchIt() {
        assertThat(after(session(set(60, 7), set(60, 10))).reps()).containsExactly(10, 10);
    }

    @Test
    void nextTarget_firstSetHadARepLeft_asksForThatRep() {
        NextTarget target = after(session(set(60, 10, 10), set(60, 10, 10)));
        assertThat(target.reason()).isEqualTo(Reason.REP_LEFT);
        assertThat(target.reps()).containsExactly(11, 10);
        assertThat(after(session(set(60, 10, 8), set(60, 10, 9))).reason()).isEqualTo(Reason.BUILD_REPS);
        // The third set has more to win than the first
        assertThat(after(session(set(60, 10, 10), set(60, 10, 10), set(60, 6, 10))).reps()).containsExactly(10, 10, 7);
    }

    @Test
    void nextTarget_bestSetAtTheTopOfTheRange_addsWeight() {
        NextTarget target = after(session(set(60, 12), set(60, 9)));
        assertThat(target.reason()).isEqualTo(Reason.TOP_OF_RANGE);
        assertThat(target.weightKg()).isEqualTo(62.5);
        assertThat(target.reps()).containsExactly(11, 8);
    }

    @Test
    void nextTarget_weightAdded_isNoStepDown() {
        Session last = session(set(60, 12), set(60, 12));
        NextTarget target = after(last);
        Session next = session(target.reps().stream().map(reps -> set(target.weightKg(), reps))
                .toArray(LoggedSet[]::new));
        assertThat(next.e1rmKg()).isGreaterThanOrEqualTo(last.e1rmKg());
    }

    @Test
    void nextTarget_highRepRange_keepsRepsHighWithMoreWeight() {
        NextTarget target = DoubleProgression.nextTarget(List.of(session(set(100, 20), set(100, 15))), new RepRange(12, 20));
        assertThat(target.weightKg()).isEqualTo(105);
        assertThat(target.reps()).containsExactly(18, 13);
    }

    @Test
    void nextTarget_heavierWeightUsedBefore_prefersItOverAComputedOne() {
        NextTarget target = after(session(set(54, 8)), session(set(47, 12)), session(set(51.5, 12)));
        assertThat(target.weightKg()).isEqualTo(54);
    }

    @Test
    void nextTarget_setsFeltEasy_addsWeight() {
        NextTarget target = after(session(set(60, 10, 7), set(60, 10, 7)));
        assertThat(target.reason()).isEqualTo(Reason.FELT_EASY);
        assertThat(target.weightKg()).isEqualTo(62.5);
    }

    @Test
    void nextTarget_repsStoppedMoving_addsWeight() {
        NextTarget target = afterSessionsOf(45, 9, 8, 9, 9);
        assertThat(target.reason()).isEqualTo(Reason.STUCK);
        assertThat(target.weightKg()).isEqualTo(47.5);
        assertThat(target.reps()).containsExactly(7);
        assertThat(target.repsSoFar()).containsExactly(9, 8, 9, 9);
    }

    @Test
    void nextTarget_oneRepMoreThanBefore_isNotStuck() {
        assertThat(afterSessionsOf(45, 8, 8, 8, 9).reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(afterSessionsOf(45, 9, 9, 9).reason()).as("too early to tell").isEqualTo(Reason.BUILD_REPS);
    }

    @Test
    void nextTarget_everyTargetMet_isNeverStuck() {
        List<Session> sessions = new ArrayList<>(List.of(session(set(60, 9), set(60, 5), set(60, 4))));
        for (int i = 1; i < 20; i++) {
            NextTarget target = DoubleProgression.nextTarget(sessions, EIGHT_TO_TWELVE);
            assertThat(target.reason()).isIn(Reason.BUILD_REPS, Reason.TOP_OF_RANGE);
            sessions.add(session(MONDAY.plusDays(3L * i), target.reps().stream()
                    .map(reps -> set(target.weightKg(), reps)).toArray(LoggedSet[]::new)));
        }
        assertThat(sessions.getLast().topSet().weightKg()).isGreaterThan(60);
    }

    @Test
    void nextTarget_endOfTheWeightStack_asksForRepsInsteadOfWeight() {
        int[] tenTimes = {10, 10, 9, 10, 10, 10, 9, 10, 10, 10};
        NextTarget target = afterSessionsOf(143, tenTimes);
        assertThat(target.reason()).isEqualTo(Reason.END_OF_STACK);
        assertThat(target.weightKg()).isEqualTo(143);
        assertThat(target.reps()).containsExactly(11);
        assertThat(afterSessionsOf(143, Arrays.copyOf(tenTimes, 9)).reason()).isEqualTo(Reason.STUCK);
        assertThat(afterSessionsOf(143, 12, 12, 13, 13, 14, 14, 15, 15, 16, 17).reason())
                .as("past the top of the range and still going").isEqualTo(Reason.END_OF_STACK);
        // Someone who lifted more before knows that there is more
        List<Session> sessions = new ArrayList<>(List.of(session(MONDAY.minusDays(4), set(150, 3), set(150, 8))));
        IntStream.range(0, 10).forEach(i -> sessions.add(session(MONDAY.plusDays(4L * i), set(143, tenTimes[i]))));
        assertThat(DoubleProgression.nextTarget(sessions, EIGHT_TO_TWELVE).reason()).isEqualTo(Reason.STUCK);
    }

    @Test
    void nextTarget_sameWeightButNotInARow_doesNotCountAsStuck() {
        NextTarget target = after(session(set(45, 9)), session(MONDAY.plusDays(4), set(45, 9)),
                session(MONDAY.plusDays(8), set(50, 6)), session(MONDAY.plusDays(12), set(45, 9)),
                session(MONDAY.plusDays(16), set(45, 9)));
        assertThat(target.repsSoFar()).containsExactly(9, 9);
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(after(session(set(45, 9)), session(MONDAY.plusDays(4), set(45, 9)),
                session(MONDAY.plusWeeks(10), set(45, 9)), session(MONDAY.plusWeeks(11), set(45, 9))).repsSoFar())
                .as("a long break starts anew").containsExactly(9, 9);
    }

    @Test
    void nextTarget_nextWeightIsTooBigAStep_staysAtTheSameWeight() {
        NextTarget target = after(session(set(5, 12)));
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(target.weightKg()).isEqualTo(5);
        assertThat(target.reps()).containsExactly(13);
        assertThat(after(session(set(5, 15))).weightKg()).isEqualTo(6.25);
        assertThat(after(session(set(20, 12))).weightKg()).isEqualTo(22.5);
        // Fewer than six reps is too far from eight to twelve
        assertThat(afterSessionsOf(45, 6, 6, 6, 6).reason()).isEqualTo(Reason.BUILD_REPS);
    }

    @Test
    void nextTarget_severalWeights_buildsOnTheHeaviestWithinTheRange() {
        NextTarget target = after(session(set(60, 5), set(45, 11), set(45, 11)));
        assertThat(target.weightKg()).isEqualTo(45);
        assertThat(target.reps()).containsExactly(12, 11);
        assertThat(target.lastSets()).hasSize(2);
    }

    @Test
    void nextTarget_heavySetJustMissesTheRange_countsMoreThanALaterLightSet() {
        NextTarget target = after(session(set(100, 10), set(125, 7), set(80, 15)));
        assertThat(target.reason()).isEqualTo(Reason.BUILD_REPS);
        assertThat(target.weightKg()).isEqualTo(125);
        assertThat(target.reps()).containsExactly(8);
    }

    @Test
    void nextTarget_everySetWellShortOfTheRange_goesLighter() {
        NextTarget target = after(session(set(80, 5), set(80, 4)));
        assertThat(target.reason()).isEqualTo(Reason.TOO_HEAVY);
        assertThat(target.weightKg()).isEqualTo(72.5);
        assertThat(target.reps()).containsExactly(9, 8);
        assertThat(after(session(set(71, 9)), session(set(80, 5))).weightKg()).as("used before").isEqualTo(71);
    }

    @Test
    void nextTarget_noRangeSet_derivesItFromRecentSets() {
        assertThat(DoubleProgression.nextTarget(List.of(session(set(100, 5), set(100, 4))), null).range())
                .isEqualTo(new RepRange(3, 5));
        assertThat(DoubleProgression.nextTarget(List.of(session(set(100, 18), set(100, 16))), null).range())
                .isEqualTo(new RepRange(12, 20));
    }

    @Test
    void nextTarget_dropSets_doNotCountTowardsTheRange() {
        Session session = session(set(39, 12), set(39, 10), dropSet(25, 5), dropSet(20, 5), dropSet(15, 5));
        assertThat(DoubleProgression.nextTarget(List.of(session), null).range()).isEqualTo(EIGHT_TO_TWELVE);
    }

    @Test
    void nextTarget_oneLightDay_isSkipped() {
        Session usual = session(MONDAY.plusDays(4), set(70, 8), set(70, 8));
        NextTarget target = after(session(set(70, 8)), usual, session(MONDAY.plusDays(8), set(45, 12)));
        assertThat(target.skippedLightDay()).isTrue();
        assertThat(target.basedOn()).isEqualTo(usual.date());
        assertThat(target.weightKg()).isEqualTo(70);
        assertThat(target.reps()).containsExactly(9, 8);
    }

    @Test
    void nextTarget_twoLightDaysInARow_areTheNewNormal() {
        NextTarget target = after(session(set(70, 8)), session(MONDAY.plusDays(4), set(45, 11)),
                session(MONDAY.plusDays(8), set(45, 11)));
        assertThat(target.skippedLightDay()).isFalse();
        assertThat(target.weightKg()).isEqualTo(45);
    }

    @Test
    void nextTarget_lightSessionAfterALongBreak_startsLowAgain() {
        NextTarget target = after(session(set(70, 8)), session(MONDAY.plusDays(4), set(70, 8)),
                session(MONDAY.plusWeeks(12), set(45, 11)));
        assertThat(target.skippedLightDay()).isFalse();
        assertThat(target.weightKg()).isEqualTo(45);
    }

    @Test
    void nextTarget_exerciseWithoutWeight_returnsNull() {
        assertThat(after(session(new LoggedSet(SetType.NORMAL, null, null, 2.0, 600, null)))).isNull();
    }
}
