package gym.friends;

import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface PersonRepository extends Repository<PersonEntity, UUID> {

    /** Adds someone, or changes the name of who is already there. */
    @Modifying
    @Query("""
            insert into PersonEntity (userId, name) values (:userId, :name)
            on conflict (userId) do update set name = excluded.name
            """)
    void save(UUID userId, String name);

    PersonEntity getReferenceById(UUID userId);
}
