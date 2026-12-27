package gym.muscles;

import gym.exercises.MuscleGroup;
import gym.exercises.Muscles;
import gym.lifts.Lifts;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.log.Workout;
import gym.shared.Lazy;
import gym.shared.Week;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** How many sets each muscle gets: a full one from its own exercises, half of one from those it assists in. */
public final class MuscleSets {

    /**
     * Sets a week. Ten is where the research starts to see clearly better growth, and gains flatten out as sets go up.
     * Where they stop being worth it is not settled, so the top is a rule of thumb. See docs/research.md.
     */
    public static final int TARGET_MIN = 10;
    public static final int TARGET_MAX = 20;

    private final TrainingLog log;
    private final Lifts lifts;
    private final Lazy<Map<MuscleGroup, Double>> recent;

    public MuscleSets(TrainingLog log, Lifts lifts) {
        this.log = log;
        this.lifts = lifts;
        this.recent = Lazy.of(() -> in(log.recent()));
    }

    /** Muscles that got nothing are left out. */
    public Map<MuscleGroup, Double> in(List<StoredWorkout> workouts) {
        Map<MuscleGroup, Double> sets = new EnumMap<>(MuscleGroup.class);
        for (StoredWorkout stored : workouts) {
            for (Workout.Entry entry : stored.workout().entries()) {
                long working = entry.sets().stream().filter(LoggedSet::isWorking).count();
                Muscles muscles = log.exercise(entry.exerciseName()).muscles();
                for (MuscleGroup muscle : MuscleGroup.values()) {
                    double share = muscle.isTrainedInSets() ? muscles.shareOfSet(muscle) : 0;
                    if (share > 0 && working > 0) {
                        sets.merge(muscle, working * share, Double::sum);
                    }
                }
            }
        }
        return sets;
    }

    public Map<MuscleGroup, Double> in(Week week) {
        return in(log.in(week));
    }

    /** A week, over the last four weeks of the log. */
    public double recently(MuscleGroup muscle) {
        return recent.get().getOrDefault(muscle, 0.0) / TrainingLog.RECENT_WEEKS;
    }

    public MuscleHistory history(int weeks) {
        return MuscleHistory.of(log.lastWeeks(weeks), log, lifts, this);
    }
}
