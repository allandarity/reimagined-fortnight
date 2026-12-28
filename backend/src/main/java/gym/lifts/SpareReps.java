package gym.lifts;

import gym.log.LoggedSet;
import gym.log.SetType;
import java.util.List;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Checks sets that were logged as all-out, RPE 10, against the sets after them. The next set is done tired, so whoever
 * matches it had at least one rep left. In the log this was built on that happened after 36% of the sets at RPE 10, and
 * the session after went clearly better than when it didn't. See docs/research.md.
 */
public final class SpareReps {

    private static final double ALL_OUT_RPE = 10;

    private SpareReps() {
    }

    /**
     * @param tested sets at RPE 10 with another set at the same weight after them
     * @param spare how many of those had a rep left
     */
    public record Count(int tested, int spare) {

        public static Count of(List<Session> sessions) {
            List<Integer> spare = sessions.stream().map(Session::sets)
                    .flatMap(sets -> IntStream.range(0, sets.size()).mapToObj(index -> in(sets, index)))
                    .filter(reps -> reps != null).toList();
            return new Count(spare.size(), (int) spare.stream().filter(reps -> reps > 0).count());
        }
    }

    /** At least how many reps a set had left. Null when it wasn't logged as all-out or no later set can tell. */
    static @Nullable Integer in(List<LoggedSet> sets, int index) {
        LoggedSet set = sets.get(index);
        if (!isStraight(set) || set.rpe() == null || set.rpe() < ALL_OUT_RPE) {
            return null;
        }
        List<LoggedSet> later = sets.subList(index + 1, sets.size()).stream().filter(SpareReps::isStraight)
                .filter(next -> next.weightKg() >= set.weightKg()).toList();
        int spare = later.stream().mapToInt(next -> next.reps() - set.reps() + 1).max().orElse(0);
        // Fewer reps with more weight says nothing, that is what more weight does
        boolean comparable = later.stream().anyMatch(next -> next.weightKg().equals(set.weightKg()));
        return spare > 0 ? Integer.valueOf(spare) : comparable ? 0 : null;
    }

    private static boolean isStraight(LoggedSet set) {
        return set.isWeighted() && set.type() != SetType.DROPSET;
    }
}
