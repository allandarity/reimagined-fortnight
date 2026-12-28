package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.dropSet;
import static gym.Shorthand.lift;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;

import gym.lifts.NextSet.Kind;
import gym.log.LoggedSet;
import gym.log.SetType;
import java.util.List;
import org.junit.jupiter.api.Test;

class NextSetsTest {

    private static List<String> next(int usual, int sets, Session... sessions) {
        return lift(sessions).nextSets(usual, sets).stream()
                .map(set -> set.kind() + " " + set.weightKg() + " x " + set.reps()).toList();
    }

    @Test
    void nextSets_heavyAndLighterSets_onlyTheHeavyOnesGetTheTarget() {
        assertThat(next(3, 3, session(warmUp(40, 10), set(100, 9), set(100, 8), set(70, 12))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "SAME 70.0 x 12");
    }

    @Test
    void nextSets_dropSets_stayWhereTheyWere() {
        assertThat(next(4, 4, session(set(100, 9), dropSet(100, 4), set(100, 8), dropSet(100, 2))))
                .containsExactly("TARGET 100.0 x 10", "SAME 100.0 x 4", "TARGET 100.0 x 8", "SAME 100.0 x 2");
    }

    @Test
    void nextSets_lighterSetsSkippedLastTime_comeFromTheLastTimeTheyWereDone() {
        Session full = session(MONDAY, set(95, 9), set(95, 8), dropSet(60, 8));
        Session shorter = session(MONDAY.plusDays(4), set(100, 9), set(100, 8));
        assertThat(next(3, 3, full, shorter))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "SAME 60.0 x 8");
        assertThat(lift(full, shorter).nextSets(3, 3).getLast().doneOn()).isEqualTo(MONDAY);
        // Too long ago to go by
        Session muchLater = session(MONDAY.plusWeeks(8), set(100, 9), set(100, 8));
        assertThat(next(3, 3, full, muchLater))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "EXTRA 100.0 x 8");
    }

    @Test
    void nextSets_extraSet_isLikeTheLastRegularOne() {
        assertThat(next(3, 4, session(set(100, 9), set(100, 8), set(70, 12))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "SAME 70.0 x 12", "EXTRA 70.0 x 12");
        assertThat(next(3, 4, session(set(100, 9), set(100, 8), dropSet(70, 6))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "EXTRA 100.0 x 8", "SAME 70.0 x 6");
    }

    @Test
    void nextSets_extraSetAfterOneToFailure_hasFewerReps() {
        LoggedSet toFailure = new LoggedSet(SetType.FAILURE, 70.0, 13, null, null, 10.0);
        assertThat(next(3, 4, session(set(100, 9), set(100, 8), toFailure)))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "SAME 70.0 x 13", "EXTRA 70.0 x 10");
        // Always at least one fewer, but a set has a rep
        assertThat(next(1, 2, session(new LoggedSet(SetType.FAILURE, null, 2, null, null, null))))
                .containsExactly("SAME null x 2", "EXTRA null x 1");
        assertThat(next(1, 2, session(new LoggedSet(SetType.FAILURE, null, 1, null, null, null))))
                .containsExactly("SAME null x 1", "EXTRA null x 1");
    }

    @Test
    void nextSets_extraSetAfterRpe10_losesLessThanAfterFailure() {
        assertThat(next(2, 3, session(set(100, 9, 10), set(100, 8, 10))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "EXTRA 100.0 x 7");
        assertThat(next(2, 3, session(set(100, 9, 9), set(100, 8, 9))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8", "EXTRA 100.0 x 8");
    }

    @Test
    void nextSets_fewerSetsThanUsual_leavesOutTheLastOnes() {
        assertThat(next(3, 2, session(set(100, 9), set(100, 8), set(70, 12))))
                .containsExactly("TARGET 100.0 x 10", "TARGET 100.0 x 8");
    }

    @Test
    void nextSets_setsWithoutWeight_areTheSameAsLastTime() {
        LoggedSet pullUps = new LoggedSet(SetType.NORMAL, null, 8, null, null, null);
        assertThat(lift(session(pullUps, pullUps)).nextSets(2, 3)).extracting(NextSet::kind)
                .containsExactly(Kind.SAME, Kind.SAME, Kind.EXTRA);
        LoggedSet running = new LoggedSet(SetType.NORMAL, null, null, 5.0, 1800, null);
        assertThat(lift(session(running)).nextSets(1, 1)).isEmpty();
    }
}
