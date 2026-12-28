package gym.exercises;

import gym.shared.NotFoundException;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * @param customMuscles whether someone set the muscle groups, rather than us guessing them from the name
 * @param customRepRange null to derive the range from recent sets
 */
public record Exercise(UUID id, String name, Muscles muscles, boolean customMuscles,
                       @Nullable RepRange customRepRange) {

    public static NotFoundException notFound() {
        return new NotFoundException("This exercise doesn't exist.");
    }
}
