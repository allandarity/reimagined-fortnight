package gym.log;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import org.jspecify.annotations.Nullable;

/**
 * One set as logged, which is also how it is stored. Which of the numbers are present depends on the exercise: a treadmill
 * has no reps.
 */
@Embeddable
public record LoggedSet(@Enumerated(EnumType.STRING) SetType type, @Nullable Double weightKg, @Nullable Integer reps,
                        @Nullable Double distanceKm, @Nullable Integer durationSeconds, @Nullable Double rpe) {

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
