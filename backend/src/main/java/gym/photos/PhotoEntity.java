package gym.photos;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "progress_photo")
@IdClass(PhotoEntity.Key.class)
class PhotoEntity {

    record Key(UUID userId, LocalDate takenOn, Pose pose) {
    }

    @Id
    private UUID userId;
    @Id
    private LocalDate takenOn;
    @Id
    @Enumerated(EnumType.STRING)
    private Pose pose;
    /** To look at closely. */
    private byte[] fullImage;
    /** For in a row with many others. */
    private byte[] smallImage;
}
