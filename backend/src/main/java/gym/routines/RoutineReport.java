package gym.routines;

import gym.exercises.Exercise;
import gym.lifts.Lift;
import gym.lifts.LiftVolume;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * A routine with how its lifts are doing.
 *
 * @param current done in the last weeks of the log, or set up and not started yet
 * @param volumesKg of the last few times, oldest first
 */
public record RoutineReport(Routine routine, boolean current, List<PlannedLift> plan, List<Double> volumesKg) {

    /** @param lift null when every workout with this exercise was removed, like volume */
    public record PlannedLift(Exercise exercise, int sets, int timesDone, @Nullable Lift lift,
                              @Nullable LiftVolume volume) {
    }

    /** @param sets working sets in each of the last workouts, in their order, like volumesKg */
    public record Attendance(Exercise exercise, boolean planned, List<Integer> sets, List<Double> volumesKg) {
    }
}
