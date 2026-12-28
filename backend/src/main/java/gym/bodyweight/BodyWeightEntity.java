package gym.bodyweight;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "body_weight")
@IdClass(BodyWeightEntity.Key.class)
class BodyWeightEntity {

    record Key(UUID userId, LocalDate date) {
    }

    @Id
    private UUID userId;
    @Id
    @Column(name = "measured_on")
    private LocalDate date;
    private double weightKg;
}
