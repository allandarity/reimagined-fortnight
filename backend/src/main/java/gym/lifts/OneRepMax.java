package gym.lifts;

import gym.log.LoggedSet;
import org.jspecify.annotations.Nullable;

/**
 * Epley's formula on the reps that were actually done. RPE is left out on purpose: mixing sets with and without a logged
 * RPE would show a jump in strength on the day someone starts logging it. See docs/research.md.
 */
public final class OneRepMax {

    /** Estimates get unreliable quickly above ten reps or so. Beyond this there is no estimate at all. */
    static final int MAX_REPS = 12;

    private OneRepMax() {
    }

    /** Null for a warm-up, a set without weight or one with too many reps to tell. */
    public static @Nullable Double of(LoggedSet set) {
        return set.isWeighted() ? estimate(set.weightKg(), set.reps()) : null;
    }

    /** Null with too many reps to tell. */
    public static @Nullable Double estimate(double weightKg, int reps) {
        return reps < 1 || reps > MAX_REPS ? null : epley(weightKg, reps);
    }

    private static double epley(double weightKg, int reps) {
        return reps == 1 ? weightKg : weightKg * (1 + reps / 30.0);
    }

    /** How many full reps someone with this one rep max should get, as far as the formula can be trusted. */
    static int repsWith(double oneRepMaxKg, double weightKg) {
        return (int) Math.min(MAX_REPS, Math.floor(30 * (oneRepMaxKg / weightKg - 1) + 1e-9));
    }

    // From one weight to another that is close, any number of reps will do: what the formula gets wrong is wrong for both

    /** How many reps another weight takes to be worth the same, which can be zero or less. */
    static int matchingReps(LoggedSet set, double otherWeightKg) {
        // Without the margin a rounding error could ask for a whole rep more
        return (int) Math.ceil(30 * (epley(set.weightKg(), set.reps()) / otherWeightKg - 1) - 1e-9);
    }

    /** Which weight is worth the same with another number of reps. */
    static double weightFor(int reps, LoggedSet set) {
        return epley(set.weightKg(), set.reps()) / epley(1, reps);
    }
}
