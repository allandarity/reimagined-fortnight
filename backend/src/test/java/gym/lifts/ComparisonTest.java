package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.lifts.Comparison.Performance;
import gym.lifts.Comparison.Verdict;
import gym.log.LoggedSet;
import gym.log.SetType;
import org.junit.jupiter.api.Test;

class ComparisonTest {

    private static Comparison compare(LoggedSet before, LoggedSet now) {
        return Comparison.between(Performance.of(session(MONDAY.plusDays(7), now)), Performance.of(session(before)));
    }

    private static LoggedSet withoutWeight(int reps) {
        return new LoggedSet(SetType.NORMAL, null, reps, null, null, null);
    }

    @Test
    void between_oneRepMore_isBetter() {
        assertThat(compare(set(60, 10), set(60, 11)).verdict()).isEqualTo(Verdict.UP);
        assertThat(compare(set(60, 10), set(60, 11)).changePercent()).isEqualTo(2.5, within(0.001));
        assertThat(compare(set(60, 10), set(60, 10)).verdict()).isEqualTo(Verdict.SAME);
        assertThat(compare(set(60, 10), set(60, 9)).verdict()).isEqualTo(Verdict.DOWN);
    }

    @Test
    void between_tooManyRepsForAnEstimate_hasToBeBetterInEveryWay() {
        assertThat(compare(set(20, 15), set(20, 16)).verdict()).isEqualTo(Verdict.UP);
        assertThat(compare(set(20, 15), set(22.5, 15)).verdict()).isEqualTo(Verdict.UP);
        assertThat(compare(set(20, 15), set(20, 14)).verdict()).isEqualTo(Verdict.DOWN);
        assertThat(compare(set(20, 15), set(22.5, 13)).verdict()).as("heavier, for fewer reps").isEqualTo(Verdict.SAME);
        assertThat(compare(set(20, 15), set(20, 16)).changePercent()).as("can't tell how much").isNull();
    }

    @Test
    void between_setsWithoutWeight_comparesReps() {
        assertThat(compare(withoutWeight(8), withoutWeight(9)).verdict()).isEqualTo(Verdict.UP);
        assertThat(compare(withoutWeight(8), withoutWeight(7)).verdict()).isEqualTo(Verdict.DOWN);
        assertThat(compare(withoutWeight(8), set(10, 8)).verdict()).as("first time with a weight").isEqualTo(Verdict.UP);
    }

    @Test
    void between_cardio_isNotJudged() {
        LoggedSet run = new LoggedSet(SetType.NORMAL, null, null, 5.0, 1500, null);
        assertThat(compare(run, run).verdict()).isEqualTo(Verdict.SAME);
    }

    @Test
    void between_nothingBefore_isNoImprovement() {
        Comparison first = Comparison.between(Performance.of(session(set(60, 10))), null);
        assertThat(first.verdict()).isEqualTo(Verdict.FIRST);
        assertThat(first.hasPrevious()).isFalse();
        assertThat(first.isImprovement()).isFalse();
    }
}
