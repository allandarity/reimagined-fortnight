package gym.lifts;

import gym.log.LoggedSet;
import gym.shared.Median;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * A set with what the numbers say about it.
 *
 * @param spareReps at least how many reps a set logged at RPE 10 had left, null when nothing can tell
 * @param expectedReps what the sessions before pointed to, only when the best set stayed clearly below that
 */
public record CheckedSet(LoggedSet set, @Nullable Integer spareReps, @Nullable Integer expectedReps) {

    private static final int SESSIONS_TO_COMPARE = 3;
    /** One rep fewer happens to everyone. */
    private static final int CLEARLY_FEWER_REPS = 2;
    private static final double ALL_OUT_RPE = 10;

    /** @param before the sessions of the same lift up to this one, oldest first */
    static List<CheckedSet> in(Session session, List<Session> before) {
        List<LoggedSet> sets = session.sets();
        LoggedSet best = sets.stream().filter(set -> OneRepMax.of(set) != null)
                .max(Comparator.comparing(OneRepMax::of)).orElse(null);
        return IntStream.range(0, sets.size()).mapToObj(index -> new CheckedSet(sets.get(index),
                SpareReps.in(sets, index), sets.get(index) == best ? expectedReps(best, before) : null)).toList();
    }

    /** Only for an all-out set, because staying below what is possible is no surprise otherwise. */
    private static @Nullable Integer expectedReps(LoggedSet best, List<Session> before) {
        List<Double> estimates = before.reversed().stream().map(Session::e1rmKg).filter(Objects::nonNull)
                .limit(SESSIONS_TO_COMPARE).toList();
        if (best.rpe() == null || best.rpe() < ALL_OUT_RPE || estimates.size() < SESSIONS_TO_COMPARE) {
            return null;
        }
        int expected = OneRepMax.repsWith(Median.of(estimates), best.weightKg());
        return expected - best.reps() >= CLEARLY_FEWER_REPS ? expected : null;
    }
}
