package gym.lifts;

import static gym.Shorthand.dropSet;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;

import gym.log.LoggedSet;
import gym.log.SetType;
import org.junit.jupiter.api.Test;

class SessionTest {

    private static LoggedSet withoutWeight(int reps) {
        return new LoggedSet(SetType.NORMAL, null, reps, null, null, null);
    }

    @Test
    void topSet_setsWithWeight_isTheHeaviestWithTheMostReps() {
        Session session = session(warmUp(80, 5), set(60, 12), set(70, 5), set(70, 6), dropSet(50, 20));
        assertThat(session.topSet()).isEqualTo(set(70, 6));
        assertThat(session.reps()).as("without the warm-up").isEqualTo(12 + 5 + 6 + 20);
        assertThat(session.volumeKg()).isEqualTo(60 * 12 + 70 * 11 + 50 * 20);
    }

    @Test
    void topSet_setsWithoutWeight_isTheOneWithTheMostReps() {
        Session pullUps = session(withoutWeight(8), withoutWeight(10), withoutWeight(6));
        assertThat(pullUps.topSet()).isEqualTo(withoutWeight(10));
        assertThat(pullUps.e1rmKg()).isNull();
        assertThat(pullUps.volumeKg()).isZero();
        assertThat(session(withoutWeight(0)).topSet()).isNull();
    }

    @Test
    void topSet_cardio_returnsNull() {
        assertThat(session(new LoggedSet(SetType.NORMAL, null, null, 5.0, 1500, 7.0)).topSet()).isNull();
    }

    @Test
    void straightSets_dropSets_onlyCountWhenThereIsNothingElse() {
        assertThat(session(set(60, 10), dropSet(40, 15)).straightSets()).containsExactly(set(60, 10));
        assertThat(session(dropSet(40, 15)).straightSets()).containsExactly(dropSet(40, 15));
    }

    @Test
    void averageRpe_someSetsWithoutRpe_averagesTheOthers() {
        LoggedSet easyWarmUp = new LoggedSet(SetType.WARMUP, 20.0, 10, null, null, 2.0);
        assertThat(session(easyWarmUp, set(60, 10, 8), set(60, 9, 9), set(60, 8)).averageRpe()).isEqualTo(8.5);
        assertThat(session(easyWarmUp, set(60, 10)).averageRpe()).isNull();
    }
}
