package gym.photos;

import java.time.LocalDate;

/** There is one per day and pose, so a second try replaces the first. */
public record ProgressPhoto(LocalDate takenOn, Pose pose) {
}
