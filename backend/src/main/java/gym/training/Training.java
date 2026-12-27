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
    private final Collection<SavedRoutine> saved;
    private Lifts lifts;
    private MuscleSets muscles;
    private Tips tips;
    private Routines routines;
    private WorkoutReviews workouts;
    private WeekReports weeks;

    /** @param exercises every exercise that the workouts and plans mention, by name */
    public Training(Collection<StoredWorkout> logged, Map<String, Exercise> exercises, Collection<SavedRoutine> saved) {
        this.log = new TrainingLog(logged, exercises);
        this.saved = saved;
    }

    public TrainingLog log() {
        return log;
    }

    public Lifts lifts() {
        if (lifts == null) {
            lifts = new Lifts(log);
        }
        return lifts;
    }

    public MuscleSets muscles() {
        if (muscles == null) {
            muscles = new MuscleSets(log, lifts());
        }
        return muscles;
    }

    public Tips tips() {
        if (tips == null) {
            tips = new Tips(lifts(), muscles());
        }
        return tips;
    }

    public Routines routines() {
        if (routines == null) {
            routines = new Routines(log, lifts(), saved);
        }
        return routines;
    }

    public WorkoutReviews workouts() {
        if (workouts == null) {
            workouts = new WorkoutReviews(log, lifts(), muscles(), routines());
        }
        return workouts;
    }

    public WeekReports weeks() {
        if (weeks == null) {
            weeks = new WeekReports(log, lifts(), muscles(), workouts());
        }
        return weeks;
    }

    public WeekPlan nextWeek(LocalDate today) {
        List<RoutineReport> inTurn = routines().inTurn();
        return WeekPlanner.planAfter(today, log, inTurn, tips().held());
    }
}
