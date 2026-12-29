package gym.lifts;

import gym.exercises.Exercise;
import gym.log.LoggedSet;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/** An exercise with everything that was ever logged for it. */
public final class Lift {

    private static final int RECENT_SESSIONS = 6;

    private final Exercise exercise;
    private final List<Session> sessions;
    /** Where the session of a workout is in the list. */
    private final Map<UUID, Integer> places = new HashMap<>();
    // Worked out when a page first asks for them, as most pages need only some
    private @Nullable Progress progress;
    private @Nullable NextTarget nextTarget;
    private @Nullable List<PersonalRecord> records;
    private @Nullable Map<UUID, List<PersonalRecord>> recordsByWorkout;

    /** @param sessions at least one, oldest first */
    public Lift(Exercise exercise, List<Session> sessions) {
        this.exercise = exercise;
        this.sessions = List.copyOf(sessions);
        for (int place = 0; place < sessions.size(); place++) {
            places.put(sessions.get(place).workoutId(), place);
        }
    }

    public Exercise exercise() {
        return exercise;
    }

    /** Oldest first. */
    public List<Session> sessions() {
        return sessions;
    }

    /** Oldest first. Someone who did it twice has no last six sessions, so then it is those two. */
    public List<Session> lastSessions(int count) {
        return sessions.subList(Math.max(0, sessions.size() - count), sessions.size());
    }

    public LocalDate lastTrained() {
        return sessions.getLast().date();
    }

    public int workingSets() {
        return sessions.stream().mapToInt(session -> session.workingSets().size()).sum();
    }

    /** Null for exercises without a weight. */
    public @Nullable Double heaviestKg() {
        return sessions.stream().flatMap(Session::weightedSets).map(LoggedSet::weightKg)
                .max(Comparator.naturalOrder()).orElse(null);
    }

    public Progress progress() {
        if (progress == null) {
            progress = Progress.of(sessions);
        }
        return progress;
    }

    /** How it was going back then. */
    public Progress progressAfter(Session session) {
        return Progress.of(sessions.subList(0, places.get(session.workoutId()) + 1));
    }

    /** Null when the last session had no sets with a weight. */
    public @Nullable NextTarget nextTarget() {
        if (nextTarget == null) {
            nextTarget = DoubleProgression.nextTarget(sessions, exercise.customRepRange());
        }
        return nextTarget;
    }

    /**
     * Every set for next time, the lighter ones included. Empty for cardio.
     *
     * @param usual how many sets it normally is
     * @param sets how many it should be next time
     */
    public List<NextSet> nextSets(int usual, int sets) {
        return NextSets.of(sessions, nextTarget(), usual, sets);
    }

    /** At RPE 10 in the last few sessions. */
    public SpareReps.Count allOutSets() {
        return SpareReps.Count.of(lastSessions(RECENT_SESSIONS));
    }

    /** Oldest first. */
    public List<PersonalRecord> records() {
        if (records == null) {
            records = PersonalRecord.in(sessions);
        }
        return records;
    }

    public List<RepBest> repBests() {
        return RepBest.in(sessions);
    }

    // What the workout page asks: how did this lift go in that workout?

    public Session sessionIn(UUID workoutId) {
        return sessions.get(places.get(workoutId));
    }

    public List<CheckedSet> checkedSets(Session session) {
        return CheckedSet.in(session, sessions.subList(0, places.get(session.workoutId())));
    }

    public Comparison compareWithPrevious(UUID workoutId) {
        int place = places.get(workoutId);
        return Comparison.between(Comparison.Performance.of(sessions.get(place)),
                place == 0 ? null : Comparison.Performance.of(sessions.get(place - 1)));
    }

    public List<PersonalRecord> recordsIn(UUID workoutId) {
        if (recordsByWorkout == null) {
            recordsByWorkout = records().stream().collect(Collectors.groupingBy(PersonalRecord::workoutId));
        }
        return recordsByWorkout.getOrDefault(workoutId, List.of());
    }

    /** Null the first time, and when there is no weight on either side to hold against the other. */
    public @Nullable TargetResult targetResultIn(UUID workoutId) {
        int place = places.get(workoutId);
        Session session = sessions.get(place);
        if (place == 0 || session.weightedSets().findAny().isEmpty()) {
            return null;
        }
        NextTarget before = DoubleProgression.nextTarget(sessions.subList(0, place), exercise.customRepRange());
        return before == null ? null : TargetResult.of(before, session);
    }

    /** The target as it stood after this workout, or null if the exercise was trained again since. */
    public @Nullable NextTarget targetAfter(UUID workoutId) {
        return sessions.getLast().workoutId().equals(workoutId) ? nextTarget() : null;
    }
}
