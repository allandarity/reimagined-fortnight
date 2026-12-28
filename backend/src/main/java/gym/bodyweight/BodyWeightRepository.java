package gym.bodyweight;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

public interface BodyWeightRepository extends Repository<BodyWeightEntity, BodyWeightEntity.Key> {

    List<BodyWeight> findByUserIdOrderByDate(UUID userId);

    /** Replaces the weight of a day that already has one. */
    @Modifying
    @Query("""
            insert into BodyWeightEntity (userId, date, weightKg) values (:userId, :date, :weightKg)
            on conflict (userId, date) do update set weightKg = excluded.weightKg
            """)
    void save(UUID userId, LocalDate date, double weightKg);

    /** @return 0 when there was none on that day */
    int deleteByUserIdAndDate(UUID userId, LocalDate date);
}
