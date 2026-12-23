package gym.domain;

import java.time.LocalDate;
import java.util.List;

/**
 * @param firstWeek null when nothing has been logged, like lastWeek
 * @param typical the mean of the four weeks before
 */
public record WeekReport(Week week, Week firstWeek, Week lastWeek, Totals totals, Totals previous, Average typical,
                         List<MuscleSets> muscles, List<LiftComparison> lifts, List<LiftRecord> records,
                         List<WorkoutReview.Summary> workouts, List<Day> days, List<SetBucket> repZones,
                         List<SetBucket> effort) {

    /** @param setsSoFar working sets from Monday up to and including this day */
    public record Day(LocalDate date, int workingSets, double volumeKg, int setsSoFar, double typicalSetsSoFar) {
    }

    /** @param records how many lifts set a record, not how many records there were */
    public record Totals(Week week, int workouts, int workingSets, int reps, double volumeKg, long minutes, int records,
                         int liftsCompared, int liftsImproved, Double averageRpe) {
    }

    public record Average(double workouts, double workingSets, double volumeKg, double minutes) {
    }

    public record MuscleSets(MuscleGroup muscle, double sets, double previousSets, double typicalSets) {
    }

    public record LiftComparison(Exercise exercise, Comparison comparison) {
    }

    public record LiftRecord(Exercise exercise, PersonalRecord record) {
    }

    public record MuscleHistory(List<Week> weeks, List<TrainedMuscle> muscles) {
    }

    /**
     * @param sets per week, in the order of the weeks
     * @param recentSets a week, over the last four weeks up to the last workout
     * @param earlierSets a week, over the part of the period before that, or null when there is none
     * @param exercises what the recent sets were done with, most sets first
     */
    public record TrainedMuscle(MuscleGroup muscle, List<Double> sets, double recentSets, Double earlierSets,
                                List<Contribution> exercises) {
    }

    /** @param sets a week for this muscle */
    public record Contribution(Lift lift, double sets) {
    }

    /**
     * Ten sets is where the research starts to see clearly better growth, and gains flatten out as sets go up. Where they
     * stop being worth it is not settled, so the top is a rule of thumb. See docs/research.md.
     */
    public static final int TARGET_SETS_MIN = 10;
    public static final int TARGET_SETS_MAX = 20;
}
