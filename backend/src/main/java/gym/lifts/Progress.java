package gym.lifts;

import java.time.LocalDate;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Where a lift is heading.
 *
 * @param changePercent null when it is too early to tell
 * @param currentE1rmKg the best of the last few sessions
 * @param recentE1rmKg oldest first
 */
public record Progress(Trend trend, @Nullable Double changePercent, @Nullable Double currentE1rmKg,
                       @Nullable Double bestE1rmKg, @Nullable LocalDate bestE1rmDate, int sessionsSinceBest,
                       List<Double> recentE1rmKg) {

    private static final int SESSIONS_PER_SIDE = 4;
    private static final int SESSIONS_TO_TELL = 6;
    /** After more than this a lift starts anew, as it is no wonder that it went down. */
    private static final int BREAK_WEEKS = 6;
    /** About how much an estimate varies from one session to the next without anything having changed. */
    private static final double NOISE_PERCENT = 2.5;
    private static final int RECENT_SESSIONS = 12;

    /**
     * The best of the last four sessions against the best of the four before. So a new best counts right away, and a few
     * bad days, or a visit to another gym, don't count at all.
     */
    static Progress of(List<Session> sessions) {
        List<Session> estimated = sessions.stream().filter(session -> session.e1rmKg() != null).toList();
        if (estimated.isEmpty()) {
            return new Progress(Trend.NEW, null, null, null, null, 0, List.of());
        }
        List<Double> values = estimated.stream().map(Session::e1rmKg).toList();
        int best = IntStream.range(0, values.size()).boxed().max(Comparator.comparing(values::get)).orElseThrow();
        List<Double> newestFirst = sinceLastBreak(estimated).reversed().stream().map(Session::e1rmKg).toList();
        double current = Collections.max(newestFirst.stream().limit(SESSIONS_PER_SIDE).toList());

        Trend trend = Trend.NEW;
        Double change = null;
        if (newestFirst.size() >= SESSIONS_TO_TELL) {
            double before = Collections.max(newestFirst.stream().skip(SESSIONS_PER_SIDE).limit(SESSIONS_PER_SIDE).toList());
            change = Comparison.percentChange(before, current);
            trend = change > NOISE_PERCENT ? Trend.CLIMBING : change < -NOISE_PERCENT ? Trend.SLIPPING : Trend.HOLDING;
        }
        return new Progress(trend, change, current, values.get(best), estimated.get(best).date(),
                values.size() - 1 - best, values.subList(Math.max(0, values.size() - RECENT_SESSIONS), values.size()));
    }

    private static List<Session> sinceLastBreak(List<Session> sessions) {
        int from = sessions.size() - 1;
        while (from > 0 && !sessions.get(from - 1).date().isBefore(sessions.get(from).date().minusWeeks(BREAK_WEEKS))) {
            from--;
        }
        return sessions.subList(from, sessions.size());
    }
}
