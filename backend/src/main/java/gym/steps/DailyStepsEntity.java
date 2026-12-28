package gym.steps;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "daily_steps")
@IdClass(DailyStepsEntity.Key.class)
class DailyStepsEntity {

    record Key(UUID userId, LocalDate date) {
    }

    @Id
    private UUID userId;
    @Id
    @Column(name = "walked_on")
    private LocalDate date;
    private int steps;
}
