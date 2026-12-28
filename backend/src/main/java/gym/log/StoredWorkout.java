package gym.log;

import java.time.LocalDate;
import java.util.UUID;

public record StoredWorkout(UUID id, Workout workout) {

    public LocalDate date() {
        return workout.startedAt().toLocalDate();
    }
}
