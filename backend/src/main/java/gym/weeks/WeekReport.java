package gym.weeks;

import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.lifts.Comparison;
import gym.lifts.PersonalRecord;
import gym.shared.Week;
import gym.workouts.WorkoutSummary;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * One week up close.
 *
 * @param firstWeek null when nothing has been logged, like lastWeek
 * @param typical the mean of the four weeks before
 * @param lifts biggest gain first
 * @param records newest first
 */
public record WeekReport(Week week, @Nullable Week firstWeek, @Nullable Week lastWeek, WeekTotals totals,
                         WeekTotals previous, Average typical, List<TrainedMuscle> muscles, List<ComparedLift> lifts,
                         List<LiftRecord> records, List<WorkoutSummary> workouts, List<Day> days,
                         List<SetBucket> repZones, List<SetBucket> effort) {

    public record Average(double workouts, double workingSets, double volumeKg, double minutes) {
    }

    /** Sets this week, last week and in a usual week. */
    public record TrainedMuscle(MuscleGroup muscle, double sets, double previousSets, double typicalSets) {
    }

    /** The best of this week against the best of the week the lift was last trained before that. */
    public record ComparedLift(Exercise exercise, Comparison comparison) {
    }

    public record LiftRecord(Exercise exercise, PersonalRecord record) {
    }

    /** @param setsSoFar working sets from Monday up to and including this day */
    public record Day(LocalDate date, int workingSets, double volumeKg, int setsSoFar, double typicalSetsSoFar) {
    }
}
