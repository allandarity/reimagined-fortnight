package gym.workouts;

import gym.lifts.SpareReps;
import gym.log.StoredWorkout;
import gym.routines.Routine;
import org.jspecify.annotations.Nullable;

/**
 * One workout in a list of many.
 *
 * @param records how many lifts set a record, not how many records there were
 * @param allOut the sets logged at RPE 10
 * @param routine null when it isn't part of one
 */
public record WorkoutSummary(StoredWorkout stored, int exercises, int workingSets, double volumeKg, int records,
                             int liftsCompared, int liftsImproved, @Nullable Double averageRpe,
                             SpareReps.Count allOut, @Nullable Routine routine) {

    public boolean isRoutineMatched() {
        return routine != null && routine.matched().contains(stored.id());
    }

    public long minutes() {
        return stored.workout().minutes();
    }
}
