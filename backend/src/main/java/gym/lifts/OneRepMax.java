package gym.lifts;

import gym.log.LoggedSet;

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
    public static Double of(LoggedSet set) {
        return set.isWeighted() ? estimate(set.weightKg(), set.reps()) : null;
    }

    static Double estimate(double weightKg, int reps) {
        if (reps < 1 || reps > MAX_REPS) {
            return null;
        }
        return reps == 1 ? weightKg : weightKg * (1 + reps / 30.0);
    }

    /** How many full reps someone with this one rep max should get, as far as the formula can be trusted. */
    static int repsWith(double oneRepMaxKg, double weightKg) {
        return (int) Math.min(MAX_REPS, Math.floor(30 * (oneRepMaxKg / weightKg - 1) + 1e-9));
    }

    /** How many reps another weight takes to get at least the same estimate, which can be zero or less. */
    static int matchingReps(LoggedSet set, double otherWeightKg) {
        double estimate = estimate(set.weightKg(), Math.min(set.reps(), MAX_REPS));
        // Without the margin a rounding error could ask for a whole rep more
        return (int) Math.ceil(30 * (estimate / otherWeightKg - 1) - 1e-9);
    }
}
