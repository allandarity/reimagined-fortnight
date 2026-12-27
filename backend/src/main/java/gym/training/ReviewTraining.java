package gym.training;

import gym.exercises.ExerciseStore;
import gym.exercises.Muscles;
import gym.exercises.RepRange;
import gym.friends.ShareTraining;
import gym.log.WorkoutStore;
import gym.routines.RoutineStore;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Looks at someone's training, and corrects what is in it. */
@Service
public class ReviewTraining {

    private final WorkoutStore workouts;
    private final ExerciseStore exercises;
    private final RoutineStore routines;
    private final ShareTraining sharing;

    ReviewTraining(WorkoutStore workouts, ExerciseStore exercises, RoutineStore routines, ShareTraining sharing) {
        this.workouts = workouts;
        this.exercises = exercises;
        this.routines = routines;
        this.sharing = sharing;
    }

    /** @param person whose training to show: a friend, or null for their own */
    @Transactional(readOnly = true)
    public Training of(UserId viewer, UUID person) {
        UserId user = sharing.visibleTo(viewer, person);
        return new Training(workouts.all(user), exercises.all(user), routines.all(user));
    }

    @Transactional
    public void deleteWorkout(UserId user, UUID workoutId) {
        if (!workouts.delete(user, workoutId)) {
            throw noSuchWorkout();
        }
    }

    /** @param repRange null to go back to the range derived from recent sets */
    @Transactional
    public void updateExercise(UserId user, UUID exerciseId, Muscles muscles, RepRange repRange) {
        if (!exercises.update(user, exerciseId, muscles, repRange)) {
            throw ExerciseStore.noSuchExercise();
        }
    }

    public static NotFoundException noSuchWorkout() {
        return new NotFoundException("This workout doesn't exist, or it was removed.");
    }
}
