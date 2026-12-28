package gym.weeks;

import gym.shared.Week;
import org.jspecify.annotations.Nullable;

/** @param records how many lifts set a record, not how many records there were */
public record WeekTotals(Week week, int workouts, int workingSets, int reps, double volumeKg, long minutes, int records,
                         int liftsCompared, int liftsImproved, @Nullable Double averageRpe) {
}
