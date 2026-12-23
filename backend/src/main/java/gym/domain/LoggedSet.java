package gym.domain;

/** One set as logged. Which of the numbers are present depends on the exercise: a treadmill has no reps. */
public record LoggedSet(SetType type, Double weightKg, Integer reps, Double distanceKm, Integer durationSeconds,
                        Double rpe) {

    /** Everything but warm-ups counts towards volume, records and progress. */
    public boolean isWorking() {
        return type != SetType.WARMUP;
    }

    boolean isWeighted() {
        return isWorking() && weightKg != null && weightKg > 0 && reps != null && reps > 0;
    }

    double volumeKg() {
        return isWeighted() ? weightKg * reps : 0;
    }

    Double e1rmKg() {
        return isWeighted() ? OneRepMax.estimate(weightKg, reps) : null;
    }

    /** At least as heavy for at least as many reps, and better in one of the two. */
    boolean beats(LoggedSet other) {
        return weightKg >= other.weightKg && reps >= other.reps
                && (weightKg > other.weightKg || reps > other.reps);
    }
}
