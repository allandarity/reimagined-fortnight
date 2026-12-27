package gym.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class LatestTest {

    @Test
    void isTheEndOfTheList() {
        assertThat(Latest.of(List.of(1, 2, 3, 4), 3)).containsExactly(2, 3, 4);
    }

    @Test
    void isEverythingWhenThereIsLess() {
        assertThat(Latest.of(List.of(1, 2), 3)).containsExactly(1, 2);
        assertThat(Latest.of(List.of(), 3)).isEmpty();
    }
}
