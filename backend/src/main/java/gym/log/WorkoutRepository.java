package gym.log;

import gym.shared.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

public interface WorkoutRepository extends Repository<WorkoutEntity, UUID> {

    /** Oldest first. */
    @Query("""
            select w from WorkoutEntity w join fetch w.entries e join fetch e.exercise
            where w.userId = :userId order by w.startedAt
            """)
    List<WorkoutEntity> findLog(UUID userId);

    WorkoutEntity save(WorkoutEntity workout);

    /** @return 0 when there is no such workout, or when it isn't theirs */
    @Modifying
    @Query("delete from WorkoutEntity w where w.id = :id and w.userId = :userId")
    int delete(UUID id, UUID userId);

    /** Everything someone logged, oldest first. */
    default List<StoredWorkout> logOf(UserId user) {
        return findLog(user.value()).stream()
                .map(workout -> new StoredWorkout(workout.id(), workout.toWorkout())).toList();
    }
}
