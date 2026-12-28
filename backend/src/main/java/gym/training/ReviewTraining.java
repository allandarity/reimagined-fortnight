package gym.training;

import gym.exercises.Exercise;
import gym.exercises.ExerciseRepository;
import gym.exercises.Muscles;
import gym.exercises.RepRange;
import gym.friends.ShareTraining;
import gym.log.WorkoutRepository;
import gym.routines.RoutineRepository;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Looks at someone's training, and corrects what is in it. */
@Service
public class ReviewTraining {

    private final WorkoutRepository workouts;
    private final ExerciseRepository exercises;
    private final RoutineRepository routines;
    private final ShareTraining sharing;

    ReviewTraining(WorkoutRepository workouts, ExerciseRepository exercises, RoutineRepository routines,
                   ShareTraining sharing) {
        this.workouts = workouts;
        this.exercises = exercises;
        this.routines = routines;
        this.sharing = sharing;
    }

    /** @param person whose training to show: a friend, or null for their own */
    @Transactional(readOnly = true)
    public Training of(UserId viewer, @Nullable UUID person) {
        UserId user = sharing.visibleTo(viewer, person);
        return new Training(workouts.logOf(user), exercises.byName(user), routines.plansOf(user));
    }

    @Transactional
    public void deleteWorkout(UserId user, UUID workoutId) {
        if (workouts.delete(workoutId, user.value()) == 0) {
            throw noSuchWorkout();
        }
    }

    /** @param repRange null to go back to the range derived from recent sets */
    @Transactional
    public void updateExercise(UserId user, UUID exerciseId, Muscles muscles, @Nullable RepRange repRange) {
        exercises.findByIdAndUserId(exerciseId, user.value()).orElseThrow(Exercise::notFound).update(muscles, repRange);
    }

    public static NotFoundException noSuchWorkout() {
        return new NotFoundException("This workout doesn't exist, or it was removed.");
    }
}
