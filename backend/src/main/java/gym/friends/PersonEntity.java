package gym.friends;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** The name friends see. Only people who invite someone or accept an invite are in here. */
@Entity
@Table(name = "person")
class PersonEntity {

    @Id
    private UUID userId;
    private String name;

    protected PersonEntity() {
    }

    PersonEntity(UUID userId, String name) {
        this.userId = userId;
        this.name = name;
    }
}
