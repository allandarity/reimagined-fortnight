package gym.domain;

import static gym.domain.Training.MONDAY;
import static gym.domain.Training.lift;
import static gym.domain.Training.session;
import static gym.domain.Training.set;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.domain.Lift.Trend;
import java.util.stream.DoubleStream;
import org.junit.jupiter.api.Test;

class LiftTest {

    private static Lift liftWithWeights(double... weights) {
        return lift(DoubleStream.of(weights).mapToObj(weight -> session(set(weight, 10))).toArray(Session[]::new));
    }

    @Test
    void estimatesOneRepMaxOnlyForUpToTwelveReps() {
        assertThat(OneRepMax.estimate(100, 1)).isEqualTo(100);
        assertThat(OneRepMax.estimate(90, 10)).isEqualTo(120, within(0.001));
        assertThat(OneRepMax.estimate(60, 13)).isNull();
    }

    @Test
    void climbsWhenTheLastThreeSessionsBeatTheThreeBefore() {
        Lift.Progress progress = liftWithWeights(100, 100, 100, 105, 105, 105).progress();
        assertThat(progress.trend()).isEqualTo(Trend.CLIMBING);
        assertThat(progress.changePercent()).isEqualTo(5, within(0.001));
    }

    @Test
    void oneBadDayDoesNotMakeALiftSlip() {
        assertThat(liftWithWeights(100, 100, 100, 100, 100, 50).progress().trend()).isEqualTo(Trend.HOLDING);
    }

    @Test
    void smallChangesAreNoise() {
        assertThat(liftWithWeights(100, 100, 100, 102, 102, 102).progress().trend()).isEqualTo(Trend.HOLDING);
        assertThat(liftWithWeights(100, 100, 100, 97, 97, 97).progress().trend()).isEqualTo(Trend.SLIPPING);
    }

    @Test
    void needsSixSessionsForATrend() {
        assertThat(liftWithWeights(100, 110, 120, 130, 140).progress().trend()).isEqualTo(Trend.NEW);
    }

    @Test
    void countsSessionsSinceTheBest() {
        assertThat(liftWithWeights(100, 120, 110, 110).progress().sessionsSinceBest()).isEqualTo(2);
    }

    @Test
    void aHeavySetIsAlsoTheBestForFewerReps() {
        var bests = lift(session(MONDAY.minusDays(200), set(100, 5)), session(MONDAY, set(80, 8))).repBests();
        assertThat(bests).hasSize(8);
        assertThat(bests.get(2)).isEqualTo(new Lift.RepBest(3, 100, MONDAY.minusDays(200), 80.0));
        assertThat(bests.get(7)).isEqualTo(new Lift.RepBest(8, 80, MONDAY, 80.0));
    }
}
