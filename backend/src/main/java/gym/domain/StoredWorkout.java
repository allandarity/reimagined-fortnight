package gym.domain;

import java.util.UUID;

public record StoredWorkout(UUID id, Workout workout) {
}
