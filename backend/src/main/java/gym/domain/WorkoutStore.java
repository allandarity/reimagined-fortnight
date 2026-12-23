package gym.domain;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Everything is scoped to a user, so that nobody can reach the data of someone else by guessing an id. */
public interface WorkoutStore {

    /** Makes a second upload by the same user wait until this transaction is done. */
    void lock(UserId user);

    List<StoredWorkout> workouts(UserId user);

    /** By name. */
    Map<String, Exercise> exercises(UserId user);

    void addExercises(UserId user, Collection<Exercise> exercises);

    /** @return false when there is no such exercise */
    boolean updateExercise(UserId user, UUID exerciseId, Muscles muscles, RepRange repRange);

    /** Adds workouts, or replaces the ones with an id that is already there. Their exercises have to exist. */
    void save(UserId user, Collection<StoredWorkout> workouts);

    /** @return false when there is no such workout */
    boolean delete(UserId user, UUID workoutId);

    void addImport(UserId user, ImportRecord record);

    /** Newest first. */
    List<ImportRecord> imports(UserId user, int limit);
}
