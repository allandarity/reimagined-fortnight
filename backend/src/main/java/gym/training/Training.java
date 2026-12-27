package gym.training;

import gym.exercises.Exercise;
import gym.lifts.Lifts;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.muscles.MuscleSets;
import gym.routines.RoutineReport;
import gym.routines.Routines;
import gym.routines.SavedRoutine;
import gym.routines.WeekPlan;
import gym.routines.WeekPlanner;
import gym.shared.Lazy;
import gym.tips.Tips;
import gym.weeks.WeekReports;
import gym.workouts.WorkoutReviews;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * The training of one person, and the way to everything there is to say about it. Each part builds on the ones before it
 * and is worked out when it is first asked for, so a page doesn't wait for what it doesn't show.
 */
public final class Training {

    private final TrainingLog log;
    private final Lazy<Lifts> lifts;
    private final Lazy<MuscleSets> muscles;
    private final Lazy<Tips> tips;
    private final Lazy<Routines> routines;
    private final Lazy<WorkoutReviews> workouts;
    private final Lazy<WeekReports> weeks;

    /** @param exercises every exercise that the workouts and plans mention, by name */
    public Training(Collection<StoredWorkout> logged, Map<String, Exercise> exercises, Collection<SavedRoutine> saved) {
        this.log = new TrainingLog(logged, exercises);
        this.lifts = Lazy.of(() -> new Lifts(log));
        this.muscles = Lazy.of(() -> new MuscleSets(log, lifts()));
        this.tips = Lazy.of(() -> new Tips(lifts(), muscles()));
        this.routines = Lazy.of(() -> new Routines(log, lifts(), saved));
        this.workouts = Lazy.of(() -> new WorkoutReviews(log, lifts(), muscles(), routines()));
        this.weeks = Lazy.of(() -> new WeekReports(log, lifts(), muscles(), workouts()));
    }

    public TrainingLog log() {
        return log;
    }

    public Lifts lifts() {
        return lifts.get();
    }

    public MuscleSets muscles() {
        return muscles.get();
    }

    public Tips tips() {
        return tips.get();
    }

    public Routines routines() {
        return routines.get();
    }

    public WorkoutReviews workouts() {
        return workouts.get();
    }

    public WeekReports weeks() {
        return weeks.get();
    }

    public WeekPlan nextWeek(LocalDate today) {
        List<RoutineReport> inTurn = routines().inTurn();
        return WeekPlanner.planAfter(today, log, inTurn, tips().held());
    }
}
