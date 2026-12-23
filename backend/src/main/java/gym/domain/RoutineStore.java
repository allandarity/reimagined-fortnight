package gym.domain;

import java.util.List;
import java.util.UUID;

/** Plans that were set up by hand. */
public interface RoutineStore {

    List<SavedRoutine> routines(UserId user);

    /** Adds the plan, or replaces the one that is there. Its exercises have to exist. */
    void save(UserId user, SavedRoutine routine);

    /** @return false when there is no such plan */
    boolean delete(UserId user, UUID id);
}
