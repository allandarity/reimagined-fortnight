package gym.lifts;

import gym.exercises.Exercise;
import gym.log.LoggedSet;
import gym.shared.Lazy;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** An exercise with everything that was ever logged for it. */
public final class Lift {

    private final Exercise exercise;
    private final List<Session> sessions;
    /** Where the session of a workout is in the list. */
    private final Map<UUID, Integer> places = new HashMap<>();
    private final Lazy<Progress> progress;
    private final Lazy<NextTarget> nextTarget;
    private final Lazy<List<PersonalRecord>> records;
    private final Lazy<Map<UUID, List<PersonalRecord>>> recordsByWorkout;

    /** @param sessions at least one, oldest first */
    public Lift(Exercise exercise, List<Session> sessions) {
        this.exercise = exercise;
        this.sessions = List.copyOf(sessions);
        for (int place = 0; place < sessions.size(); place++) {
            places.put(sessions.get(place).workoutId(), place);
        }
        this.progress = Lazy.of(() -> Progress.of(this.sessions));
        this.nextTarget = Lazy.of(() -> NextTarget.after(this.sessions, exercise.customRepRange()));
        this.records = Lazy.of(() -> PersonalRecord.in(this.sessions));
        this.recordsByWorkout = Lazy.of(() -> records().stream()
                .collect(Collectors.groupingBy(PersonalRecord::workoutId)));
    }

    public Exercise exercise() {
        return exercise;
    }

    /** Oldest first. */
    public List<Session> sessions() {
        return sessions;
    }

    public LocalDate lastTrained() {
        return sessions.getLast().date();
    }

    public int workingSets() {
        return sessions.stream().mapToInt(session -> session.workingSets().size()).sum();
    }

    /** Null for exercises without a weight. */
    public Double heaviestKg() {
        return sessions.stream().flatMap(Session::weightedSets).map(LoggedSet::weightKg)
                .max(Comparator.naturalOrder()).orElse(null);
    }

    public Progress progress() {
        return progress.get();
    }

    /** Null when the last session had no sets with a weight. */
    public NextTarget nextTarget() {
        return nextTarget.get();
    }

    /** Oldest first. */
    public List<PersonalRecord> records() {
        return records.get();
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
        return recordsByWorkout.get().getOrDefault(workoutId, List.of());
    }

    /** The target as it stood after this workout, or null if the exercise was trained again since. */
    public NextTarget targetAfter(UUID workoutId) {
        return sessions.getLast().workoutId().equals(workoutId) ? nextTarget() : null;
    }
}
