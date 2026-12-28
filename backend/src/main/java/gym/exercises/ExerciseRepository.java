package gym.exercises;

import gym.shared.UserId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.repository.Repository;

/**
 * Like every repository here, this one only has what it declares, and everything it declares asks for the user. JpaRepository
 * would add findById and findAll, which also find what belongs to someone else.
 */
public interface ExerciseRepository extends Repository<ExerciseEntity, UUID> {

    List<ExerciseEntity> findByUserId(UUID userId);

    Optional<ExerciseEntity> findByIdAndUserId(UUID id, UUID userId);

    List<ExerciseEntity> saveAll(Iterable<ExerciseEntity> exercises);

    /** By name, which is all an export has. */
    default Map<String, Exercise> byName(UserId user) {
        return findByUserId(user.value()).stream().map(ExerciseEntity::toExercise)
                .collect(Collectors.toMap(Exercise::name, Function.identity()));
    }
}
