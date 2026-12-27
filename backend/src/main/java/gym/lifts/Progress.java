package gym.lifts;

import gym.shared.Median;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/**
 * Where a lift is heading.
 *
 * @param changePercent null while the lift is new
 * @param recentE1rmKg oldest first
 */
public record Progress(Trend trend, Double changePercent, Double currentE1rmKg, Double bestE1rmKg, LocalDate bestE1rmDate,
                       int sessionsSinceBest, List<Double> recentE1rmKg) {

    private static final int SESSIONS_PER_SIDE = 3;
    /** About how much an estimate varies from one session to the next without anything having changed. */
    private static final double NOISE_PERCENT = 2.5;
    private static final int RECENT_SESSIONS = 12;

    /** Medians of three sessions on either side, so that one bad day or one great day doesn't decide the trend. */
    static Progress of(List<Session> sessions) {
        List<Session> estimated = sessions.stream().filter(session -> session.e1rmKg() != null).toList();
        if (estimated.isEmpty()) {
            return new Progress(Trend.NEW, null, null, null, null, 0, List.of());
        }
        List<Double> values = estimated.stream().map(Session::e1rmKg).toList();
        List<Double> newestFirst = values.reversed();
        int best = IntStream.range(0, values.size()).boxed().max(Comparator.comparing(values::get)).orElseThrow();
        double current = Median.of(newestFirst.stream().limit(SESSIONS_PER_SIDE).toList());

        Trend trend = Trend.NEW;
        Double change = null;
        if (values.size() >= 2 * SESSIONS_PER_SIDE) {
            double before = Median.of(newestFirst.subList(SESSIONS_PER_SIDE, 2 * SESSIONS_PER_SIDE));
            change = Comparison.percentChange(before, current);
            trend = change > NOISE_PERCENT ? Trend.CLIMBING : change < -NOISE_PERCENT ? Trend.SLIPPING : Trend.HOLDING;
        }
        return new Progress(trend, change, current, values.get(best), estimated.get(best).date(),
                values.size() - 1 - best, newestFirst.stream().limit(RECENT_SESSIONS).toList().reversed());
    }
}
