package gym.lifts;

import gym.log.LoggedSet;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.TreeMap;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * The heaviest weight for at least this many reps.
 *
 * @param recentWeightKg the same over the last three months, null when there was none
 */
public record RepBest(int reps, double weightKg, LocalDate date, @Nullable Double recentWeightKg) {

    private static final int RECENT_DAYS = 90;

    static List<RepBest> in(List<Session> sessions) {
        LocalDate recentFrom = sessions.getLast().date().minusDays(RECENT_DAYS);
        return IntStream.rangeClosed(1, OneRepMax.MAX_REPS).mapToObj(reps -> of(reps, sessions, recentFrom))
                .filter(Objects::nonNull).toList();
    }

    private static @Nullable RepBest of(int reps, List<Session> sessions, LocalDate recentFrom) {
        // Keyed by weight, keeping the first day it was reached
        TreeMap<Double, LocalDate> weights = new TreeMap<>();
        Double recent = null;
        for (Session session : sessions) {
            for (LoggedSet set : session.weightedSets().filter(set -> set.reps() >= reps).toList()) {
                weights.putIfAbsent(set.weightKg(), session.date());
                if (session.date().isAfter(recentFrom) && (recent == null || set.weightKg() > recent)) {
                    recent = set.weightKg();
                }
            }
        }
        return weights.isEmpty() ? null
                : new RepBest(reps, weights.lastKey(), weights.lastEntry().getValue(), recent);
    }
}
