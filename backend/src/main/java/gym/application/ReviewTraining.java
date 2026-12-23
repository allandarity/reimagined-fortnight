package gym.application;

import gym.domain.Muscles;
import gym.domain.NotFoundException;
import gym.domain.RepRange;
import gym.domain.RoutineStore;
import gym.domain.TrainingLog;
import gym.domain.UserId;
import gym.domain.WorkoutStore;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewTraining {

    private final WorkoutStore store;
    private final RoutineStore routines;
    private final ShareTraining sharing;

    ReviewTraining(WorkoutStore store, RoutineStore routines, ShareTraining sharing) {
        this.store = store;
        this.routines = routines;
        this.sharing = sharing;
    }

    /** @param person whose training to show: a friend, or null for their own */
    @Transactional(readOnly = true)
    public TrainingLog logOf(UserId viewer, UUID person) {
        return ownLogOf(sharing.visibleTo(viewer, person));
    }

    TrainingLog ownLogOf(UserId user) {
        return new TrainingLog(store.workouts(user), store.exercises(user), routines.routines(user));
    }

    @Transactional
    public void deleteWorkout(UserId user, UUID workoutId) {
        if (!store.delete(user, workoutId)) {
            throw noSuchWorkout();
        }
    }

    /** @param repRange null to go back to the range derived from recent sets */
    @Transactional
    public void updateExercise(UserId user, UUID exerciseId, Muscles muscles, RepRange repRange) {
        if (!store.updateExercise(user, exerciseId, muscles, repRange)) {
            throw noSuchExercise();
        }
    }

    public static NotFoundException noSuchWorkout() {
        return new NotFoundException("This workout doesn't exist, or it was removed.");
    }

    public static NotFoundException noSuchExercise() {
        return new NotFoundException("This exercise doesn't exist.");
    }
}
