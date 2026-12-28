package gym.routines;

import gym.lifts.Lift;
import gym.lifts.Lifts;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.log.Workout;
import gym.routines.RoutineReport.Attendance;
import gym.routines.RoutineReport.PlannedLift;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/** The routines someone trains by, whether they set them up or we learned them from the names of their workouts. */
public final class Routines {

    private static final int CURRENT_WEEKS = 6;
    private static final int ATTENDANCE_WORKOUTS = 12;

    private final TrainingLog log;
    private final Lifts lifts;
    private final List<Routine> routines;
    private final Map<UUID, Routine> byWorkout = new HashMap<>();

    public Routines(TrainingLog log, Lifts lifts, Collection<SavedRoutine> saved) {
        this.log = log;
        this.lifts = lifts;
        this.routines = RoutineFinder.find(log.workouts(), saved);
        routines.forEach(routine -> routine.workouts().forEach(stored -> byWorkout.put(stored.id(), routine)));
    }

    /** The ones in use first, and of those the one done last. */
    public List<RoutineReport> all() {
        return routines.stream().map(this::report)
                .sorted(Comparator.comparing(RoutineReport::current).reversed()
                        .thenComparing(report -> report.routine().lastDone(),
                                Comparator.nullsFirst(Comparator.reverseOrder()))
                        .thenComparing(report -> report.routine().name())).toList();
    }

    public Optional<RoutineReport> find(UUID id) {
        return routines.stream().filter(routine -> routine.id().equals(id)).findFirst().map(this::report);
    }

    /** The routine that a workout was part of, or null. */
    public @Nullable Routine of(StoredWorkout stored) {
        return byWorkout.get(stored.id());
    }

    /** The ones in use, longest ago first. In a rotation that is the order in which their turn comes. */
    public List<RoutineReport> inTurn() {
        return all().stream().filter(RoutineReport::current)
                .sorted(Comparator.comparing(report -> report.routine().lastDone(),
                        Comparator.nullsFirst(Comparator.naturalOrder()))).toList();
    }

    private RoutineReport report(Routine routine) {
        boolean current = routine.lastDone() == null
                || routine.lastDone().isAfter(log.lastDay().minusWeeks(CURRENT_WEEKS));
        List<PlannedLift> plan = routine.plan().stream().map(planned -> {
            Lift lift = lifts.named(planned.exercise());
            return new PlannedLift(log.exercise(planned.exercise()), planned.sets(),
                    routine.timesDone(planned.exercise()), lift, lift == null ? null : lifts.volume(lift));
        }).toList();
        return new RoutineReport(routine, current, plan,
                routine.recentWorkouts().stream().map(stored -> volumeKg(stored.workout())).toList());
    }

    /** What was done and what was left out in the last workouts, most often done first. */
    public List<Attendance> attendance(Routine routine) {
        List<Workout> recent = routine.lastWorkouts(ATTENDANCE_WORKOUTS).stream()
                .map(StoredWorkout::workout).toList();
        Set<String> planned = routine.plan().stream().map(Routine.Planned::exercise).collect(Collectors.toSet());
        return recent.stream().flatMap(workout -> workout.exerciseNames().stream()).distinct()
                .map(name -> new Attendance(log.exercise(name), planned.contains(name),
                        recent.stream().map(workout -> (int) workout.workingSets(name).count()).toList(),
                        recent.stream().map(workout -> volumeKg(workout, name)).toList()))
                .sorted(Comparator.comparing((Attendance row) ->
                        row.sets().stream().filter(sets -> sets > 0).count()).reversed()).toList();
    }

    private static double volumeKg(Workout workout) {
        return workout.workingSets().mapToDouble(LoggedSet::volumeKg).sum();
    }

    private static double volumeKg(Workout workout, String exercise) {
        return workout.workingSets(exercise).mapToDouble(LoggedSet::volumeKg).sum();
    }
}
