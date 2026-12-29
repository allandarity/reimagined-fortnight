package gym.workouts;

import gym.lifts.Comparison;
import gym.lifts.Lift;
import gym.lifts.Lifts;
import gym.lifts.Session;
import gym.lifts.SpareReps;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.muscles.MuscleSets;
import gym.routines.Routine;
import gym.routines.Routines;
import gym.workouts.WorkoutReview.ReviewedExercise;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** How each workout went, exercise by exercise against the time before. */
public final class WorkoutReviews {

    private static final int HISTORY_WORKOUTS = 12;

    private final TrainingLog log;
    private final Lifts lifts;
    private final MuscleSets muscles;
    private final Routines routines;

    public WorkoutReviews(TrainingLog log, Lifts lifts, MuscleSets muscles, Routines routines) {
        this.log = log;
        this.lifts = lifts;
        this.muscles = muscles;
        this.routines = routines;
    }

    /** Oldest first. */
    public List<WorkoutSummary> all() {
        return summarize(log.workouts());
    }

    public List<WorkoutSummary> summarize(List<StoredWorkout> workouts) {
        return workouts.stream().map(this::summarize).toList();
    }

    public WorkoutSummary summarize(StoredWorkout stored) {
        List<Lift> trained = lifts.in(stored);
        List<Session> sessions = trained.stream().map(lift -> lift.sessionIn(stored.id())).toList();
        List<Comparison> comparisons = trained.stream().filter(lift -> lift.sessionIn(stored.id()).topSet() != null)
                .map(lift -> lift.compareWithPrevious(stored.id())).filter(Comparison::hasPrevious).toList();
        List<LoggedSet> sets = stored.workout().workingSets().toList();
        return new WorkoutSummary(stored, trained.size(), sets.size(),
                sets.stream().mapToDouble(LoggedSet::volumeKg).sum(),
                (int) trained.stream().filter(lift -> !lift.recordsIn(stored.id()).isEmpty()).count(),
                comparisons.size(), (int) comparisons.stream().filter(Comparison::isImprovement).count(),
                Session.averageRpe(sets.stream()), SpareReps.Count.of(sessions), routines.of(stored));
    }

    public Optional<WorkoutReview> review(UUID workoutId) {
        return log.workout(workoutId).map(stored -> new WorkoutReview(summarize(stored),
                lifts.in(stored).stream().map(lift -> review(lift, stored.id())).toList(),
                muscles.in(List.of(stored)), summarize(sameRoutineUpTo(stored))));
    }

    private static ReviewedExercise review(Lift lift, UUID workoutId) {
        Session session = lift.sessionIn(workoutId);
        return new ReviewedExercise(lift.exercise(), session, lift.checkedSets(session),
                lift.compareWithPrevious(workoutId), lift.recordsIn(workoutId), lift.targetResultIn(workoutId),
                lift.targetAfter(workoutId));
    }

    private List<StoredWorkout> sameRoutineUpTo(StoredWorkout stored) {
        Routine routine = routines.of(stored);
        if (routine == null) {
            return List.of(stored);
        }
        int end = routine.workouts().indexOf(stored) + 1;
        return routine.workouts().subList(Math.max(0, end - HISTORY_WORKOUTS), end);
    }
}
