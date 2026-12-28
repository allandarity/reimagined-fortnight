package gym.lifts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.session;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class LiftVolumeTest {

    private static final LocalDate TODAY = MONDAY;
    /** The first days of the last four weeks and of the four before. */
    private static final LocalDate RECENT = TODAY.minusDays(27);
    private static final LocalDate BEFORE = TODAY.minusDays(55);

    private static final List<Session> SESSIONS = List.of(
            session(BEFORE.minusDays(1), set(500, 1)),
            session(BEFORE, set(50, 10), set(50, 10)),
            session(RECENT.minusDays(1), set(50, 12)),
            session(RECENT, warmUp(30, 10), set(60, 10)),
            session(TODAY, set(60, 10), set(60, 10), set(60, 10)));

    @Test
    void of_eightWeeks_averagesTheLastFourAndTheFourBefore() {
        LiftVolume volume = LiftVolume.of(SESSIONS, BEFORE.minusDays(1), TODAY);
        assertThat(volume.recent()).isEqualTo(new LiftVolume.Block(2400 / 4.0, 4 / 4.0, 40 / 4.0));
        assertThat(volume.before()).isEqualTo(new LiftVolume.Block(1600 / 4.0, 3 / 4.0, 32 / 4.0));
        assertThat(volume.changePercent()).isEqualTo(50, within(0.001));
        assertThat(volume.lastSessionKg()).isEqualTo(1800);
        assertThat(volume.sessionBeforeKg()).isEqualTo(600);
    }

    @Test
    void of_shortLog_hasNothingToCompareWith() {
        LiftVolume volume = LiftVolume.of(SESSIONS.subList(4, 5), BEFORE.plusDays(1), TODAY);
        assertThat(volume.before()).isNull();
        assertThat(volume.changePercent()).isNull();
        assertThat(volume.sessionBeforeKg()).isNull();
    }

    @Test
    void of_newLiftInALongLog_hasNoChangePercent() {
        LiftVolume volume = LiftVolume.of(SESSIONS.subList(4, 5), BEFORE, TODAY);
        assertThat(volume.before()).isEqualTo(new LiftVolume.Block(0, 0, 0));
        assertThat(volume.changePercent()).isNull();
    }
}
