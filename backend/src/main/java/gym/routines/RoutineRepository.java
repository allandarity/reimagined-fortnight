package gym.routines;

import gym.shared.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

public interface RoutineRepository extends Repository<RoutineEntity, RoutineEntity.Key> {

    @Query("""
            select r from RoutineEntity r join fetch r.plan line join fetch line.exercise
            where r.userId = :userId order by r.name, r.id
            """)
    List<RoutineEntity> findWithPlan(UUID userId);

    /** Adds the plan, or replaces the one that is there. */
    RoutineEntity save(RoutineEntity routine);

    /** @return 0 when there is no such plan */
    @Modifying
    @Query("delete from RoutineEntity r where r.userId = :userId and r.id = :id")
    int delete(UUID userId, UUID id);

    /** Plans that were set up by hand, by name. */
    default List<SavedRoutine> plansOf(UserId user) {
        return findWithPlan(user.value()).stream().map(RoutineEntity::toRoutine).toList();
    }
}
