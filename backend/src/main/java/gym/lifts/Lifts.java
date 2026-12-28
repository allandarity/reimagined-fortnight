package gym.lifts;

import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.log.Workout;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** The same log, but by exercise instead of by workout. */
public final class Lifts {

    private static final int CURRENT_WEEKS = 6;

    private final TrainingLog log;
    /** By name, in the order they were first done. */
    private final Map<String, Lift> lifts = new LinkedHashMap<>();

    public Lifts(TrainingLog log) {
        this.log = log;
        Map<String, List<Session>> sessions = new LinkedHashMap<>();
        log.workouts().forEach(stored -> sessionsIn(stored).forEach((exercise, session) ->
                sessions.computeIfAbsent(exercise, name -> new ArrayList<>()).add(session)));
        sessions.forEach((exercise, all) -> lifts.put(exercise, new Lift(log.exercise(exercise), all)));
    }

    /** An exercise that comes back later in the same workout is still one session. */
    private static Map<String, Session> sessionsIn(StoredWorkout stored) {
        Map<String, Session> sessions = new LinkedHashMap<>();
        for (Workout.Entry entry : stored.workout().entries()) {
            Session session = new Session(stored.id(), stored.workout().startedAt(), entry.notes(), entry.sets());
            sessions.merge(entry.exerciseName(), session, (first, second) -> new Session(first.workoutId(),
                    first.startedAt(), first.notes() != null ? first.notes() : second.notes(),
                    Stream.concat(first.sets().stream(), second.sets().stream()).toList()));
        }
        return sessions;
    }

    /** In the order they were first done. */
    public Collection<Lift> all() {
        return lifts.values();
    }

    public List<Lift> mostDoneFirst() {
        return lifts.values().stream()
                .sorted(Comparator.comparing((Lift lift) -> lift.sessions().size()).reversed()
                        .thenComparing(lift -> lift.exercise().name())).toList();
    }

    /** The ones with a weight that were trained in the last six weeks of the log. */
    public List<Lift> current() {
        if (log.isEmpty()) {
            return List.of();
        }
        LocalDate since = log.lastDay().minusWeeks(CURRENT_WEEKS);
        return mostDoneFirst().stream().filter(lift -> lift.lastTrained().isAfter(since))
                .filter(lift -> lift.heaviestKg() != null).toList();
    }

    public Optional<Lift> find(UUID exerciseId) {
        return lifts.values().stream().filter(lift -> lift.exercise().id().equals(exerciseId)).findFirst();
    }

    /** Null when it was never done, or when all workouts with it were removed. */
    public @Nullable Lift named(String exercise) {
        return lifts.get(exercise);
    }

    /** In the order they were done. */
    public List<Lift> in(StoredWorkout stored) {
        return stored.workout().exerciseNames().stream().map(lifts::get).toList();
    }

    public LiftVolume volume(Lift lift) {
        return LiftVolume.of(lift.sessions(), log.firstDay(), log.lastDay());
    }
}
