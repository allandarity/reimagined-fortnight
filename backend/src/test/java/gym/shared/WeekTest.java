package gym.shared;

import static gym.Shorthand.MONDAY;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WeekTest {

    @Test
    void of_sunday_returnsTheWeekThatStartedOnMonday() {
        assertThat(Week.of(MONDAY.plusDays(6))).isEqualTo(new Week(MONDAY));
        assertThat(Week.of(MONDAY.plusDays(7))).isEqualTo(new Week(MONDAY.plusDays(7)));
    }

    @Test
    void through_anotherWeek_listsEveryWeekUpToIt() {
        Week week = new Week(MONDAY);
        assertThat(week.through(week)).containsExactly(week);
        assertThat(week.previous().through(week.next())).containsExactly(week.previous(), week, week.next());
        assertThat(week.through(week.previous())).isEmpty();
    }
}
