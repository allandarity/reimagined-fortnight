package gym.lifts;

import static gym.Shorthand.lift;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import gym.lifts.PersonalRecord.Kind;
import org.junit.jupiter.api.Test;

class PersonalRecordTest {

    @Test
    void records_firstSession_onlySetsTheBar() {
        assertThat(lift(session(set(100, 5))).records()).isEmpty();
    }

    @Test
    void records_heavierThanEver_isARecordForWeightAndStrength() {
        assertThat(lift(session(set(100, 5)), session(set(105, 5))).records()).extracting(PersonalRecord::kind)
                .containsExactly(Kind.HEAVIEST_WEIGHT, Kind.BEST_E1RM);
    }

    @Test
    void records_heavySingle_isOnlyAWeightRecord() {
        assertThat(lift(session(set(100, 10)), session(set(105, 1))).records()).extracting(PersonalRecord::kind)
                .containsExactly(Kind.HEAVIEST_WEIGHT);
    }

    @Test
    void records_moreRepsAtAnEarlierWeight_isARecord() {
        var records = lift(session(set(100, 5), set(80, 8)), session(set(80, 9))).records();
        assertThat(records).singleElement().satisfies(record -> {
            assertThat(record.kind()).isEqualTo(Kind.MOST_REPS);
            assertThat(record.value()).isEqualTo(9);
            assertThat(record.previousValue()).isEqualTo(8);
        });
    }

    @Test
    void records_asManyRepsAsAHeavierSet_isNoRecord() {
        assertThat(lift(session(set(100, 10)), session(set(60, 10))).records()).isEmpty();
    }

    @Test
    void records_severalSessions_compareWithTheBestAndNotTheLast() {
        var records = lift(session(set(20, 15)), session(set(100, 5)), session(set(90, 5)), session(set(95, 6)),
                session(set(20, 15)), session(set(100, 7))).records();
        assertThat(records).extracting(PersonalRecord::kind, PersonalRecord::value, PersonalRecord::previousValue)
                .containsExactly(tuple(Kind.HEAVIEST_WEIGHT, 100.0, 20.0), tuple(Kind.MOST_REPS, 6.0, 5.0),
                        tuple(Kind.BEST_E1RM, OneRepMax.estimate(100, 7), OneRepMax.estimate(100, 5)),
                        tuple(Kind.MOST_REPS, 7.0, 5.0));
    }

    @Test
    void records_equalToTheBest_isNoRecord() {
        assertThat(lift(session(set(100, 5)), session(set(100, 5))).records()).isEmpty();
    }

    @Test
    void records_heavyWarmUp_doesNotCount() {
        assertThat(lift(session(set(100, 5)), session(warmUp(150, 5), set(90, 5))).records()).isEmpty();
    }
}
