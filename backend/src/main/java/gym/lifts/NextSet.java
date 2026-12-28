package gym.lifts;

import gym.log.SetType;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/**
 * One set to do next time. {@link NextSets} puts them together.
 *
 * @param weightKg null for exercises without a weight
 * @param doneOn when it was last done like this, for a set that stays the same
 */
public record NextSet(Kind kind, SetType type, @Nullable Double weightKg, int reps, @Nullable LocalDate doneOn) {

    public enum Kind {
        /** One of the heaviest sets, which the next target is about. */
        TARGET,
        /** A lighter set or a drop set, as it was last time. */
        SAME,
        /** One more than last time, like the last regular set. After an all-out one it has fewer reps. */
        EXTRA
    }
}
