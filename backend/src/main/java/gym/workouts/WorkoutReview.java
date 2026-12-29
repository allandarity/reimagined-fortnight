package gym.workouts;

import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.lifts.CheckedSet;
import gym.lifts.Comparison;
import gym.lifts.NextTarget;
import gym.lifts.PersonalRecord;
import gym.lifts.Session;
import gym.lifts.TargetResult;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * One workout up close.
 *
 * @param routineHistory the last workouts of the same routine up to this one, oldest first
 */
public record WorkoutReview(WorkoutSummary summary, List<ReviewedExercise> exercises, Map<MuscleGroup, Double> muscles,
                            List<WorkoutSummary> routineHistory) {

    /**
     * @param targetResult null when there was no target, as on the first time
     * @param nextTarget null when there is nothing to build on, or the exercise was trained again since
     */
    public record ReviewedExercise(Exercise exercise, Session session, List<CheckedSet> sets, Comparison comparison,
                                   List<PersonalRecord> records, @Nullable TargetResult targetResult,
                                   @Nullable NextTarget nextTarget) {
    }
}
