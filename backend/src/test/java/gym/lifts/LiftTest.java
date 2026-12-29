package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.lift;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.lifts.TargetResult.Outcome;
import gym.log.LoggedSet;
import gym.log.SetType;
import java.util.Arrays;
import java.util.stream.DoubleStream;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LiftTest {

    private static Lift liftWithWeights(double... weights) {
        return lift(DoubleStream.of(weights).mapToObj(weight -> session(set(weight, 10))).toArray(Session[]::new));
    }

    @Test
    void estimate_upToTwelveReps_returnsOneRepMaxAndNullAbove() {
        assertThat(OneRepMax.estimate(100, 1)).isEqualTo(100);
        assertThat(OneRepMax.estimate(90, 10)).isEqualTo(120, within(0.001));
        assertThat(OneRepMax.estimate(60, 13)).isNull();
    }

    @Test
    void progress_lastFourSessionsBeatTheFourBefore_isClimbing() {
        Progress progress = liftWithWeights(100, 95, 90, 95, 105, 95, 95, 95).progress();
        assertThat(progress.trend()).isEqualTo(Trend.CLIMBING);
        assertThat(progress.changePercent()).isEqualTo(5, within(0.001));
        assertThat(progress.currentE1rmKg()).isEqualTo(140, within(0.001));
    }

    @Test
    void progress_newBestInTheLastSession_countsRightAway() {
        assertThat(liftWithWeights(100, 100, 100, 100, 100, 100, 100, 105).progress().trend()).isEqualTo(Trend.CLIMBING);
    }

    @Test
    void progress_aFewBadDays_isStillHolding() {
        assertThat(liftWithWeights(100, 100, 100, 100, 100, 70, 50, 60).progress().trend()).isEqualTo(Trend.HOLDING);
    }

    @Test
    void progress_smallChange_isHolding() {
        assertThat(liftWithWeights(100, 100, 100, 100, 102, 102, 102, 102).progress().trend()).isEqualTo(Trend.HOLDING);
        assertThat(liftWithWeights(100, 100, 100, 100, 97, 97, 97, 97).progress().trend()).isEqualTo(Trend.SLIPPING);
    }

    @Test
    void progress_fewerThanSixSessions_isNew() {
        assertThat(liftWithWeights(100, 110, 120, 130, 140).progress().trend()).isEqualTo(Trend.NEW);
        assertThat(liftWithWeights(100, 110, 120, 130, 140, 150).progress().trend()).isEqualTo(Trend.CLIMBING);
    }

    @Test
    void progress_longBreak_startsAnew() {
        Session[] sessions = IntStream.range(0, 14).mapToObj(i -> session(
                MONDAY.plusDays(3L * i + (i < 8 ? 0 : 60)), set(i < 8 ? 100 : 70 + i, 10))).toArray(Session[]::new);
        Progress two = lift(Arrays.copyOf(sessions, 10)).progress();
        assertThat(two.trend()).as("weaker after a break is no slipping").isEqualTo(Trend.NEW);
        assertThat(two.changePercent()).isNull();
        assertThat(two.bestE1rmKg()).as("the best stays the best").isEqualTo(100 * 4 / 3.0, within(0.001));
        assertThat(lift(sessions).progress().trend()).isEqualTo(Trend.CLIMBING);
    }

    @Test
    void progressAfter_eachSession_returnsWhereTheLiftStoodThen() {
        Lift lift = liftWithWeights(90, 105, 96, 96, 96, 96);
        assertThat(lift.sessions()).extracting(session -> lift.progressAfter(session).currentE1rmKg())
                .containsExactly(120.0, 140.0, 140.0, 140.0, 140.0, 128.0);
    }

    @Test
    void progress_sessionsAfterTheBest_areCounted() {
        assertThat(liftWithWeights(100, 120, 110, 110).progress().sessionsSinceBest()).isEqualTo(2);
    }

    @Test
    void repBests_heavySet_isAlsoTheBestForFewerReps() {
        var bests = lift(session(MONDAY.minusDays(200), set(100, 5)), session(MONDAY, set(80, 8))).repBests();
        assertThat(bests).hasSize(8);
        assertThat(bests.get(2)).isEqualTo(new RepBest(3, 100, MONDAY.minusDays(200), 80.0));
        assertThat(bests.get(7)).isEqualTo(new RepBest(8, 80, MONDAY, 80.0));
    }

    /** What came of the target after 100 kg for 10 and 8 reps, which is the same weight for 10 and 9. */
    private static Outcome outcome(LoggedSet... done) {
        Session after = session(MONDAY.plusDays(2), done);
        return lift(session(set(100, 10), set(100, 8)), after).targetResultIn(after.workoutId()).outcome();
    }

    @Test
    void targetResultIn_everySetAsAskedOrBetter_isMet() {
        assertThat(outcome(set(100, 10), set(100, 9))).isEqualTo(Outcome.MET);
        assertThat(outcome(set(100, 9), set(100, 10))).as("in another order").isEqualTo(Outcome.MET);
        assertThat(outcome(set(80, 5), set(102.5, 10), set(100, 9), set(100, 6))).as("heavier, and more sets")
                .isEqualTo(Outcome.MET);
    }

    @Test
    void targetResultIn_fewerRepsOrSetsAtTheWeight_isPartly() {
        assertThat(outcome(set(100, 10), set(100, 8))).isEqualTo(Outcome.PARTLY);
        assertThat(outcome(set(100, 12))).as("one set of the two").isEqualTo(Outcome.PARTLY);
        assertThat(outcome(set(100, 10), set(95, 9))).as("the second one lighter").isEqualTo(Outcome.PARTLY);
    }

    @Test
    void targetResultIn_nothingAtTheWeight_isLighter() {
        assertThat(outcome(warmUp(100, 1), set(97.5, 12), set(97.5, 12))).isEqualTo(Outcome.LIGHTER);
    }

    @Test
    void targetResultIn_nothingToHoldAgainst_isNull() {
        Session first = session(set(100, 10));
        LoggedSet withoutWeight = new LoggedSet(SetType.NORMAL, null, 10, null, null, null);
        Session second = session(MONDAY.plusDays(2), withoutWeight);
        Session third = session(MONDAY.plusDays(4), set(100, 10));
        Lift lift = lift(first, second, third);
        assertThat(lift.targetResultIn(first.workoutId())).as("the first time").isNull();
        assertThat(lift.targetResultIn(second.workoutId())).as("done without a weight").isNull();
        assertThat(lift.targetResultIn(third.workoutId())).as("no weight to build on").isNull();
    }
}
