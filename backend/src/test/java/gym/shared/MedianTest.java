package gym.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class MedianTest {

    @Test
    void takesTheMiddleOneWhateverTheOrder() {
        assertThat(Median.of(List.of(100, 1, 3))).isEqualTo(3);
        assertThat(Median.of(List.of(7))).isEqualTo(7);
    }

    @Test
    void takesTheMeanOfTheTwoInTheMiddle() {
        assertThat(Median.of(List.of(4.0, 1.0, 2.0, 100.0))).isEqualTo(3);
    }
}
