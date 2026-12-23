package gym.domain;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.IntStream;

/** An exercise with everything that was ever logged for it, oldest first. */
public record Lift(Exercise exercise, List<Session> sessions, List<PersonalRecord> records) {

    public enum Trend {
        CLIMBING,
        HOLDING,
        SLIPPING,
        NEW
    }

    /** @param changePercent null while the lift is new */
    public record Progress(Trend trend, Double changePercent, Double currentE1rmKg, Double bestE1rmKg,
                           LocalDate bestE1rmDate, int sessionsSinceBest, List<Double> recentE1rmKg) {
    }

    /** The heaviest weight for at least this many reps. */
    public record RepBest(int reps, double weightKg, LocalDate date, Double recentWeightKg) {
    }

    private static final int SESSIONS_PER_SIDE = 3;
    /** About how much an estimate varies from one session to the next without anything having changed. */
    private static final double NOISE_PERCENT = 2.5;
    private static final int RECENT_SESSIONS = 12;
    private static final int RECENT_DAYS = 90;
    /** One rep fewer happens to everyone. */
    private static final int CLEARLY_FEWER_REPS = 2;

    public Lift(Exercise exercise, List<Session> sessions) {
        this(exercise, sessions, PersonalRecord.in(sessions));
    }

    public LocalDate lastTrained() {
        return sessions.getLast().date();
    }

    public int workingSets() {
        return sessions.stream().mapToInt(session -> session.workingSets().size()).sum();
    }

    public Double heaviestKg() {
        return sessions.stream().flatMap(Session::weightedSets).map(LoggedSet::weightKg)
                .max(Comparator.naturalOrder()).orElse(null);
    }

    /**
     * A set with what the numbers say about it.
     *
     * @param spareReps at least how many reps a set logged at RPE 10 had left, null when nothing can tell
     * @param expectedReps what the sessions before pointed to, only when the best set stayed clearly below that
     */
    public record CheckedSet(LoggedSet set, Integer spareReps, Integer expectedReps) {
    }

    public List<CheckedSet> checkedSets(Session session) {
        List<LoggedSet> sets = session.sets();
        LoggedSet best = sets.stream().filter(set -> set.e1rmKg() != null)
                .max(Comparator.comparing(LoggedSet::e1rmKg)).orElse(null);
        return IntStream.range(0, sets.size()).mapToObj(index -> new CheckedSet(sets.get(index),
                SpareReps.in(sets, index), sets.get(index) == best ? expectedReps(session, best) : null)).toList();
    }

    /** Only for an all-out set, because staying below what is possible is no surprise otherwise. */
    private Integer expectedReps(Session session, LoggedSet best) {
        List<Double> before = last(sessions.stream()
                .filter(earlier -> earlier.startedAt().isBefore(session.startedAt()) && earlier.e1rmKg() != null)
                .toList(), SESSIONS_PER_SIDE).stream().map(Session::e1rmKg).toList();
        if (best.rpe() == null || best.rpe() < 10 || before.size() < SESSIONS_PER_SIDE) {
            return null;
        }
        int expected = OneRepMax.repsWith(Median.of(before), best.weightKg());
        return expected - best.reps() >= CLEARLY_FEWER_REPS ? expected : null;
    }

    public NextTarget nextTarget() {
        return NextTarget.after(sessions, exercise.customRepRange());
    }

    /** Medians of three sessions on either side, so that one bad day or one great day doesn't decide the trend. */
    public Progress progress() {
        List<Session> estimated = sessions.stream().filter(session -> session.e1rmKg() != null).toList();
        if (estimated.isEmpty()) {
            return new Progress(Trend.NEW, null, null, null, null, 0, List.of());
        }
        List<Double> values = estimated.stream().map(Session::e1rmKg).toList();
        int best = IntStream.range(0, values.size()).boxed().max(Comparator.comparing(values::get)).orElseThrow();
        double current = Median.of(last(values, SESSIONS_PER_SIDE));

        Trend trend = Trend.NEW;
        Double change = null;
        if (values.size() >= 2 * SESSIONS_PER_SIDE) {
            double before = Median.of(last(values, 2 * SESSIONS_PER_SIDE).subList(0, SESSIONS_PER_SIDE));
            change = Comparison.percentChange(before, current);
            trend = change > NOISE_PERCENT ? Trend.CLIMBING : change < -NOISE_PERCENT ? Trend.SLIPPING : Trend.HOLDING;
        }
        return new Progress(trend, change, current, values.get(best), estimated.get(best).date(),
                values.size() - 1 - best, last(values, RECENT_SESSIONS));
    }

    public List<RepBest> repBests() {
        LocalDate recentFrom = lastTrained().minusDays(RECENT_DAYS);
        return IntStream.rangeClosed(1, OneRepMax.MAX_REPS).mapToObj(reps -> repBest(reps, recentFrom))
                .filter(Objects::nonNull).toList();
    }

    private RepBest repBest(int reps, LocalDate recentFrom) {
        // Keyed by weight, keeping the first day it was reached
        TreeMap<Double, LocalDate> weights = new TreeMap<>();
        Double recent = null;
        for (Session session : sessions) {
            for (LoggedSet set : session.weightedSets().filter(set -> set.reps() >= reps).toList()) {
                weights.putIfAbsent(set.weightKg(), session.date());
                if (session.date().isAfter(recentFrom) && (recent == null || set.weightKg() > recent)) {
                    recent = set.weightKg();
                }
            }
        }
        return weights.isEmpty() ? null
                : new RepBest(reps, weights.lastKey(), weights.lastEntry().getValue(), recent);
    }

    /** One session against the one before it. */
    Comparison compareWithPrevious(UUID workoutId) {
        int index = indexOf(workoutId);
        return Comparison.between(Comparison.Performance.of(sessions.get(index)),
                index == 0 ? null : Comparison.Performance.of(sessions.get(index - 1)));
    }

    /** The target as it stood after this workout, or null if the exercise was trained again since. */
    NextTarget targetAfter(UUID workoutId) {
        return sessions.getLast().workoutId().equals(workoutId) ? nextTarget() : null;
    }

    List<PersonalRecord> recordsIn(UUID workoutId) {
        return records.stream().filter(record -> record.workoutId().equals(workoutId)).toList();
    }

    private int indexOf(UUID workoutId) {
        return IntStream.range(0, sessions.size()).filter(i -> sessions.get(i).workoutId().equals(workoutId))
                .findFirst().orElseThrow();
    }

    private static <T> List<T> last(List<T> values, int count) {
        return values.subList(Math.max(0, values.size() - count), values.size());
    }
}
