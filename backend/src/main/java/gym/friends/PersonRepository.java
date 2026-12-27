package gym.friends;

import java.util.UUID;
import org.springframework.data.repository.Repository;

interface PersonRepository extends Repository<PersonEntity, UUID> {

    /** Adds someone, or changes the name of who is already there. */
    PersonEntity save(PersonEntity person);

    PersonEntity getReferenceById(UUID userId);
}
