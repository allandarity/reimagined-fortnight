package gym.bodyweight;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class BodyWeightTrendTest {

    private static final LocalDate DAY = LocalDate.of(2026, 12, 1);

    @Test
    void of_weighInADayLater_movesATenthOfTheWay() {
        var trend = BodyWeightTrend.of(List.of(new BodyWeight(DAY, 80), new BodyWeight(DAY.plusDays(1), 81)));
        assertThat(trend.points()).extracting(BodyWeightTrend.Point::trendKg).containsExactly(80.0, 80.1);
    }

    @Test
    void of_weighInAfterAGap_trustsTheNewWeightMore() {
        var trend = BodyWeightTrend.of(List.of(new BodyWeight(DAY, 80), new BodyWeight(DAY.plusDays(30), 84)));
        assertThat(trend.points().getLast().trendKg()).isGreaterThan(83.5);
    }

    @Test
    void weeklyChangeKg_dailyWeighIns_returnsTheChangePerWeek() {
        var entries = IntStream.range(0, 15).mapToObj(i -> new BodyWeight(DAY.plusDays(i), 80 - i * 0.1)).toList();
        assertThat(BodyWeightTrend.of(entries).weeklyChangeKg()).isEqualTo(-0.7, within(0.0001));
    }

    @Test
    void weeklyChangeKg_tooFewWeighIns_returnsNull() {
        assertThat(BodyWeightTrend.of(List.of()).weeklyChangeKg()).isNull();
        assertThat(BodyWeightTrend.of(List.of(new BodyWeight(DAY, 80), new BodyWeight(DAY.plusDays(1), 81),
                new BodyWeight(DAY.plusDays(2), 82))).weeklyChangeKg()).isNull();
    }
}
