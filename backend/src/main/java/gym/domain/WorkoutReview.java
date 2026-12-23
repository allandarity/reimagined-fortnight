package gym.domain;

import java.util.List;
import java.util.Map;

/** @param routineHistory the last workouts of the same routine up to this one, oldest first */
public record WorkoutReview(Summary summary, List<ReviewedExercise> exercises, Map<MuscleGroup, Double> muscles,
                            List<Summary> routineHistory) {

    /**
     * @param records how many lifts set a record, not how many records there were
     * @param allOut the sets logged at RPE 10
     * @param routine null when it isn't part of one
     */
    public record Summary(StoredWorkout stored, int exercises, int workingSets, double volumeKg, int records,
                          int liftsCompared, int liftsImproved, Double averageRpe, SpareReps.Count allOut,
                          Routine routine) {

        public boolean isRoutineMatched() {
            return routine != null && routine.matched().contains(stored.id());
        }

        public long minutes() {
            return stored.workout().minutes();
        }
    }

    /** @param nextTarget null when there is nothing to build on, or the exercise was trained again since */
    public record ReviewedExercise(Exercise exercise, Session session, List<Lift.CheckedSet> sets,
                                   Comparison comparison, List<PersonalRecord> records, NextTarget nextTarget) {
    }
}
