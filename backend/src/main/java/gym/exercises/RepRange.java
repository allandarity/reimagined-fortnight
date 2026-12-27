package gym.exercises;

import gym.shared.InvalidRequestException;
import java.util.List;

public record RepRange(int min, int max) {

    private static final List<RepRange> COMMON =
            List.of(new RepRange(3, 5), new RepRange(5, 8), new RepRange(8, 12), new RepRange(12, 20));

    public RepRange {
        if (min < 1 || max < min) {
            throw new InvalidRequestException("The rep range has to start at 1 or more and end above its start.");
        }
    }

    public int nearest(int reps) {
        return Math.clamp(reps, min, max);
    }

    /** The common range that someone is already training in, going by their typical set. */
    public static RepRange around(double typicalReps) {
        return COMMON.stream().filter(range -> typicalReps <= range.max).findFirst().orElse(COMMON.getLast());
    }
}
