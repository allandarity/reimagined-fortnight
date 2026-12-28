package gym.steps;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface StepGoalRepository extends Repository<StepGoalEntity, StepGoalEntity.Key> {

    List<StepGoal> findByUserIdOrderByStartsOn(UUID userId);

    /** Replaces a goal that starts on the same day. */
    @Modifying
    @Query("""
            insert into StepGoalEntity (userId, startsOn, steps) values (:userId, :startsOn, :steps)
            on conflict (userId, startsOn) do update set steps = excluded.steps
            """)
    void save(UUID userId, LocalDate startsOn, int steps);

    void deleteByUserIdAndStartsOnAfter(UUID userId, LocalDate day);
}
