package gym.goals;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface GoalRepository extends Repository<GoalEntity, UUID> {

    List<Goal> findByUserIdOrderByMonths(UUID userId);

    /** Replaces the goal for the same thing and period. */
    @Modifying
    @Query("""
            insert into GoalEntity (id, userId, exerciseId, weightKg, reps, months, startsOn)
            values (:id, :userId, :exerciseId, :weightKg, :reps, :months, :startsOn)
            on conflict (userId, exerciseId, months)
            do update set weightKg = excluded.weightKg, reps = excluded.reps, startsOn = excluded.startsOn
            """)
    void save(UUID id, UUID userId, @Nullable UUID exerciseId, double weightKg, @Nullable Integer reps, int months,
              LocalDate startsOn);

    /** @return 0 when there is no such goal */
    int deleteByUserIdAndId(UUID userId, UUID id);
}
