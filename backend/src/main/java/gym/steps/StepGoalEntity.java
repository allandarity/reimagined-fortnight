package gym.steps;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "step_goal")
@IdClass(StepGoalEntity.Key.class)
class StepGoalEntity {

    record Key(UUID userId, LocalDate startsOn) {
    }

    @Id
    private UUID userId;
    @Id
    private LocalDate startsOn;
    private int steps;
}
