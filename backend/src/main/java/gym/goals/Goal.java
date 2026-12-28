package gym.goals;

import gym.shared.InvalidRequestException;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * A weight to reach within a period.
 *
 * @param exerciseId null when it is about body weight
 * @param reps       how often to lift it, null for body weight
 */
public record Goal(UUID id, @Nullable UUID exerciseId, double weightKg, @Nullable Integer reps, int months,
                   LocalDate startsOn) {

    private static final Set<Integer> PERIODS = Set.of(3, 6, 12);

    public Goal {
        if (!PERIODS.contains(months)) {
            throw new InvalidRequestException("A goal is for 3, 6 or 12 months.");
        }
        if ((exerciseId == null) != (reps == null)) {
            throw new InvalidRequestException("A goal for an exercise needs reps, and one for body weight has none.");
        }
    }

    public LocalDate dueOn() {
        return startsOn.plusMonths(months);
    }
}
