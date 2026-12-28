package gym.routines;

import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.lifts.Lift;
import gym.shared.Week;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** A suggestion for a week that is still to come. */
public record WeekPlan(Week week, List<PlannedWorkout> workouts, List<PlannedMuscle> muscles) {

    public record PlannedWorkout(LocalDate date, Routine routine, List<PlannedLift> lifts) {
    }

    /**
     * @param usualSets what the routine has now, so the difference is the suggestion
     * @param lift null when every workout with this exercise was removed
     */
    public record PlannedLift(Exercise exercise, int sets, int usualSets, @Nullable Lift lift) {
    }

    /** Sets this week for one muscle, with and without the suggested changes. */
    public record PlannedMuscle(MuscleGroup muscle, double sets, double usualSets) {
    }
}
