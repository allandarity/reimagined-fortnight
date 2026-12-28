package gym.goals;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "goal")
class GoalEntity {

    @Id
    private UUID id;
    private UUID userId;
    /** Null when it is about body weight. */
    private @Nullable UUID exerciseId;
    private double weightKg;
    /** Null for body weight. */
    private @Nullable Integer reps;
    private int months;
    private LocalDate startsOn;
}
