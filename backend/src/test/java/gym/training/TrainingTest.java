package gym.training;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.training;
import static org.assertj.core.api.Assertions.assertThat;

import gym.shared.Week;
import org.junit.jupiter.api.Test;

class TrainingTest {

    @Test
    void constructor_emptyLog_hasAnswersToo() {
        Training training = training();
        assertThat(training.lifts().current()).isEmpty();
        assertThat(training.muscles().history(12).weeks()).isEmpty();
        assertThat(training.routines().all()).isEmpty();
        assertThat(training.workouts().all()).isEmpty();
        assertThat(training.weeks().last(12)).isEmpty();
        assertThat(training.weeks().report(Week.of(MONDAY)).totals().workouts()).isZero();
        assertThat(training.nextWeek(MONDAY).workouts()).isEmpty();
    }
}
