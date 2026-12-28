package gym.photos;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.DayOfWeek;
import java.util.UUID;

/** The day of the week someone picked for new photos. Whoever has no fixed day isn't in here. */
@Entity
@Table(name = "photo_day")
class PhotoDayEntity {

    @Id
    private UUID userId;
    @Enumerated(EnumType.STRING)
    private DayOfWeek weekday;
}
