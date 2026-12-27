package gym.exercises;

import java.util.UUID;

/**
 * @param customMuscles whether someone set the muscle groups, rather than us guessing them from the name
 * @param customRepRange null to derive the range from recent sets
 */
public record Exercise(UUID id, String name, Muscles muscles, boolean customMuscles, RepRange customRepRange) {
}
