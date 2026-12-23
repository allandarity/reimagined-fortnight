package gym.domain;

import java.util.List;

/**
 * @param current done in the last weeks of the log, or set up and not started yet
 * @param volumesKg of the last few times, oldest first
 */
public record RoutineReport(Routine routine, boolean current, List<PlannedLift> plan, List<Double> volumesKg) {

    /** @param lift null when every workout with this exercise was removed, like volume */
    public record PlannedLift(Exercise exercise, int sets, int timesDone, Lift lift, LiftVolume volume) {
    }

    /** @param sets working sets in each of the last workouts, in their order, like volumesKg */
    public record Attendance(Exercise exercise, boolean planned, List<Integer> sets, List<Double> volumesKg) {
    }

    /** @param workouts oldest first */
    public record Detail(RoutineReport report, List<WorkoutReview.Summary> workouts, List<Attendance> attendance) {
    }
}
