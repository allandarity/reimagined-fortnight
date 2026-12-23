package gym.domain;

import static gym.domain.Training.lift;
import static gym.domain.Training.session;
import static gym.domain.Training.set;
import static gym.domain.Training.warmUp;
import static org.assertj.core.api.Assertions.assertThat;

import gym.domain.PersonalRecord.Kind;
import org.junit.jupiter.api.Test;

class PersonalRecordTest {

    @Test
    void theFirstSessionOnlySetsTheBar() {
        assertThat(lift(session(set(100, 5))).records()).isEmpty();
    }

    @Test
    void heavierThanEverIsARecordForWeightAndStrength() {
        assertThat(lift(session(set(100, 5)), session(set(105, 5))).records()).extracting(PersonalRecord::kind)
                .containsExactly(Kind.HEAVIEST_WEIGHT, Kind.BEST_E1RM);
    }

    @Test
    void aHeavySingleCanBeAWeightRecordWithoutBeingTheStrongestSet() {
        assertThat(lift(session(set(100, 10)), session(set(105, 1))).records()).extracting(PersonalRecord::kind)
                .containsExactly(Kind.HEAVIEST_WEIGHT);
    }

    @Test
    void moreRepsAtAnEarlierWeightIsARecord() {
        var records = lift(session(set(100, 5), set(80, 8)), session(set(80, 9))).records();
        assertThat(records).singleElement().satisfies(record -> {
            assertThat(record.kind()).isEqualTo(Kind.MOST_REPS);
            assertThat(record.value()).isEqualTo(9);
            assertThat(record.previousValue()).isEqualTo(8);
        });
    }

    @Test
    void repsAtALightWeightAreNoRecordWhenAHeavierSetHadAsMany() {
        assertThat(lift(session(set(100, 10)), session(set(60, 10))).records()).isEmpty();
    }

    @Test
    void equallingARecordIsNotBreakingIt() {
        assertThat(lift(session(set(100, 5)), session(set(100, 5))).records()).isEmpty();
    }

    @Test
    void warmUpsNeverCount() {
        assertThat(lift(session(set(100, 5)), session(warmUp(150, 5), set(90, 5))).records()).isEmpty();
    }
}
