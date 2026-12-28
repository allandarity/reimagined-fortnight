package gym.steps;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface DailyStepsRepository extends Repository<DailyStepsEntity, DailyStepsEntity.Key> {

    List<DailySteps> findByUserIdOrderByDate(UUID userId);

    /** Replaces the steps of a day that already has them. */
    @Modifying
    @Query("""
            insert into DailyStepsEntity (userId, date, steps) values (:userId, :date, :steps)
            on conflict (userId, date) do update set steps = excluded.steps
            """)
    void save(UUID userId, LocalDate date, int steps);

    /** @return 0 when there were none on that day */
    int deleteByUserIdAndDate(UUID userId, LocalDate date);
}
