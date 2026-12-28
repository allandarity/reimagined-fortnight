package gym.weeks;

import gym.log.LoggedSet;
import java.util.List;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;

/**
 * How many sets fall between two values, such as sets of 6 to 8 reps.
 *
 * @param max inclusive, or null when there is no upper end
 * @param typicalSets the mean of the weeks before
 */
public record SetBucket(double min, @Nullable Double max, int sets, double typicalSets) {

    private record Bounds(double min, @Nullable Double max) {

        long count(List<LoggedSet> sets, Function<LoggedSet, @Nullable Number> value) {
            return sets.stream().map(value).filter(number -> number != null && number.doubleValue() >= min
                    && (max == null || number.doubleValue() <= max)).count();
        }
    }

    /** Roughly what people mean by training for strength, in between, for size and for endurance. */
    private static final List<Bounds> REPS =
            List.of(new Bounds(1, 5.0), new Bounds(6, 8.0), new Bounds(9, 12.0), new Bounds(13, null));
    private static final List<Bounds> RPE =
            List.of(new Bounds(1, 7.5), new Bounds(8, 8.5), new Bounds(9, 9.5), new Bounds(10, 10.0));

    static List<SetBucket> byReps(List<LoggedSet> sets, List<List<LoggedSet>> before) {
        return count(REPS, LoggedSet::reps, sets, before);
    }

    /** Empty when there is no set with an RPE, now or before. */
    static List<SetBucket> byRpe(List<LoggedSet> sets, List<List<LoggedSet>> before) {
        List<SetBucket> buckets = count(RPE, LoggedSet::rpe, sets, before);
        return buckets.stream().allMatch(bucket -> bucket.sets == 0 && bucket.typicalSets == 0) ? List.of() : buckets;
    }

    private static List<SetBucket> count(List<Bounds> all, Function<LoggedSet, @Nullable Number> value,
                                         List<LoggedSet> sets, List<List<LoggedSet>> before) {
        return all.stream().map(bounds -> new SetBucket(bounds.min, bounds.max, (int) bounds.count(sets, value),
                before.stream().mapToLong(week -> bounds.count(week, value)).average().orElse(0))).toList();
    }
}
