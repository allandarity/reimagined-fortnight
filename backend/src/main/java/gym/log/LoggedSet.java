package gym.log;

/** One set as logged. Which of the numbers are present depends on the exercise: a treadmill has no reps. */
public record LoggedSet(SetType type, Double weightKg, Integer reps, Double distanceKm, Integer durationSeconds,
                        Double rpe) {

    /** Everything but warm-ups counts towards volume, records and progress. */
    public boolean isWorking() {
        return type != SetType.WARMUP;
    }

    public boolean isWeighted() {
        return isWorking() && weightKg != null && weightKg > 0 && reps != null && reps > 0;
    }

    public double volumeKg() {
        return isWeighted() ? weightKg * reps : 0;
    }
}
