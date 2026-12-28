package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.dropSet;
import static gym.Shorthand.lift;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;

import gym.log.LoggedSet;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class SpareRepsTest {

    private static List<Integer> spare(LoggedSet... sets) {
        return IntStream.range(0, sets.length).mapToObj(index -> SpareReps.in(List.of(sets), index)).toList();
    }

    @Test
    void in_nextSetMatchesATen_hadARepLeft() {
        assertThat(spare(set(60, 8, 10), set(60, 8, 10))).containsExactly(1, null);
        assertThat(spare(set(60, 8, 10), set(60, 9, 10), set(60, 7, 10))).containsExactly(2, 0, null);
        assertThat(spare(set(60, 8, 10), set(60, 6, 10))).containsExactly(0, null);
    }

    @Test
    void in_setsThatCannotBeCompared_saysNothing() {
        assertThat(spare(set(60, 8, 9), set(60, 8, 9))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(50, 12, 10))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(70, 4, 10))).containsOnlyNulls();
        assertThat(spare(set(60, 8, 10), set(70, 8, 10))).containsExactly(1, null);
        assertThat(spare(set(60, 8, 10), dropSet(60, 8))).containsOnlyNulls();
        assertThat(spare(warmUp(60, 8), set(60, 8))).containsOnlyNulls();
    }

    @Test
    void of_severalSessions_countsWhatCouldBeCheckedAndWhatHadMore() {
        Session matched = session(set(60, 8, 10), set(60, 8, 10));
        Session fewer = session(set(60, 8, 10), set(60, 6, 10), set(60, 6, 9));
        assertThat(SpareReps.Count.of(List.of(matched, fewer, session(set(60, 8)))))
                .isEqualTo(new SpareReps.Count(3, 2));
        assertThat(SpareReps.Count.of(List.of())).isEqualTo(new SpareReps.Count(0, 0));
    }

    @Test
    void checkedSets_allOutSetFarBelowTheSessionsBefore_expectsMoreReps() {
        Session[] sessions = Stream.concat(
                IntStream.range(0, 3).mapToObj(i -> session(MONDAY.plusDays(i), set(60, 10, 9))),
                Stream.of(session(MONDAY.plusDays(4), set(60, 7, 10), set(60, 5, 10)))).toArray(Session[]::new);
        Lift lift = lift(sessions);
        assertThat(lift.checkedSets(sessions[3])).extracting(CheckedSet::expectedReps).containsExactly(10, null);
        assertThat(lift.checkedSets(sessions[2])).extracting(CheckedSet::expectedReps).containsOnlyNulls();
    }
}
