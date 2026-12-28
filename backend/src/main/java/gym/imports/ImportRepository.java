package gym.imports;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface ImportRepository extends Repository<ImportEntity, UUID> {

    List<ImportRecord> findByUserIdOrderByImportedAtDesc(UUID userId, Limit limit);

    void save(ImportEntity entity);

    /** Makes a second upload by the same user wait until this transaction is done. JPA can only lock what is there already. */
    @Query(value = "select 1 from pg_advisory_xact_lock(hashtextextended(cast(:userId as text), 0))", nativeQuery = true)
    int lock(UUID userId);
}
