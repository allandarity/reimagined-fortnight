package gym.imports;

import gym.log.Workout;
import java.util.List;

/** @param rowsRead including the rejected ones, without the header */
record ParsedExport(List<Workout> workouts, int rowsRead, List<RejectedRow> rejectedRows) {
}
