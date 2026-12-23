package gym.domain;

import java.util.List;

/** @param current done in the last weeks of the log, or set up and not started yet */
public record RoutineReport(Routine routine, boolean current, List<PlannedLift> plan) {

    /** @param lift null when every workout with this exercise was removed */
    public record PlannedLift(Exercise exercise, int sets, int timesDone, Lift lift) {
    }

    /** @param sets working sets in each of the last workouts, in their order */
    public record Attendance(Exercise exercise, boolean planned, List<Integer> sets) {
    }

    /** @param workouts oldest first */
    public record Detail(RoutineReport report, List<WorkoutReview.Summary> workouts, List<Attendance> attendance) {
    }
}
