package gym.bodyweight;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Body weight swings by a kilo or more from water and food alone, so a smoothed line shows what is really going on.
 *
 * @param weeklyChangeKg null with too few weigh-ins to tell
 */
public record BodyWeightTrend(List<Point> points, @Nullable Double weeklyChangeKg) {

    public record Point(BodyWeight entry, double trendKg) {
    }

    /** How much of the old trend is left after a day. The trend moves a tenth of the way to each new weight. */
    private static final double KEPT_PER_DAY = 0.9;
    private static final int RATE_DAYS = 28;
    private static final int MIN_ENTRIES = 3;
    private static final int MIN_DAYS = 7;

    /** @param entries one per day, oldest first */
    public static BodyWeightTrend of(List<BodyWeight> entries) {
        List<Point> points = new ArrayList<>();
        for (BodyWeight entry : entries) {
            if (points.isEmpty()) {
                points.add(new Point(entry, entry.weightKg()));
                continue;
            }
            Point last = points.getLast();
            // After a gap the old trend says less, so the new weight counts for as many days as have passed
            double kept = Math.pow(KEPT_PER_DAY, daysBetween(last.entry.date(), entry.date()));
            points.add(new Point(entry, last.trendKg * kept + entry.weightKg() * (1 - kept)));
        }
        return new BodyWeightTrend(List.copyOf(points), weeklyChange(entries));
    }

    /** Least squares slope through the recent weigh-ins, which unlike the smoothed line does not lag behind. */
    private static @Nullable Double weeklyChange(List<BodyWeight> entries) {
        if (entries.isEmpty()) {
            return null;
        }
        LocalDate last = entries.getLast().date();
        List<BodyWeight> recent = entries.stream()
                .filter(entry -> daysBetween(entry.date(), last) < RATE_DAYS).toList();
        if (recent.size() < MIN_ENTRIES || daysBetween(recent.getFirst().date(), last) < MIN_DAYS) {
            return null;
        }
        double meanDay = recent.stream().mapToLong(entry -> daysBetween(entry.date(), last)).average().orElseThrow();
        double meanWeight = recent.stream().mapToDouble(BodyWeight::weightKg).average().orElseThrow();
        double covariance = 0;
        double variance = 0;
        for (BodyWeight entry : recent) {
            // Days count back from the last weigh-in, so turn them around to have time move forward
            double day = meanDay - daysBetween(entry.date(), last);
            covariance += day * (entry.weightKg() - meanWeight);
            variance += day * day;
        }
        return covariance / variance * 7;
    }

    private static long daysBetween(LocalDate from, LocalDate to) {
        return ChronoUnit.DAYS.between(from, to);
    }
}
