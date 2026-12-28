package gym.exercises;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import gym.shared.InvalidRequestException;
import org.junit.jupiter.api.Test;

class RepRangeTest {

    @Test
    void around_typicalReps_returnsTheRangeTheyFitIn() {
        assertThat(RepRange.around(1)).isEqualTo(new RepRange(3, 5));
        assertThat(RepRange.around(8)).isEqualTo(new RepRange(5, 8));
        assertThat(RepRange.around(8.5)).isEqualTo(new RepRange(8, 12));
        assertThat(RepRange.around(30)).isEqualTo(new RepRange(12, 20));
    }

    @Test
    void constructor_impossibleRange_throws() {
        assertThat(new RepRange(5, 5).max()).isEqualTo(5);
        assertThatThrownBy(() -> new RepRange(8, 5)).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> new RepRange(0, 5)).isInstanceOf(InvalidRequestException.class);
    }
}
