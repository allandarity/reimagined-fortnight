package gym.lifts;

import gym.log.LoggedSet;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;

/** What was lifted now against what was lifted before. Everything about "before" is null the first time. */
public record Comparison(Verdict verdict, @Nullable Double changePercent, Performance current,
                         @Nullable Performance previous) {

    public enum Verdict {
        UP,
        SAME,
        DOWN,
        FIRST
    }

    /** The best of one session, or of all sessions in one week. */
    public record Performance(LocalDate date, @Nullable Double e1rmKg, double volumeKg, @Nullable LoggedSet topSet) {

        public static Performance of(Session session) {
            return new Performance(session.date(), session.e1rmKg(), session.volumeKg(), session.topSet());
        }
    }

    /** Below this it is rounding, not progress: a single extra rep is already worth more than 2%. */
    private static final double NOTICEABLE_PERCENT = 0.1;

    /** @param previous null the first time */
    public static Comparison between(Performance current, @Nullable Performance previous) {
        if (previous == null) {
            return new Comparison(Verdict.FIRST, null, current, null);
        }
        if (current.e1rmKg != null && previous.e1rmKg != null) {
            double change = percentChange(previous.e1rmKg, current.e1rmKg);
            Verdict verdict = change > NOTICEABLE_PERCENT ? Verdict.UP
                    : change < -NOTICEABLE_PERCENT ? Verdict.DOWN : Verdict.SAME;
            return new Comparison(verdict, change, current, previous);
        }
        return new Comparison(compareTopSets(current.topSet, previous.topSet), null, current, previous);
    }

    public static double percentChange(double from, double to) {
        return (to / from - 1) * 100;
    }

    /** For high reps and exercises without weight, where only a set that is better in every way counts as better. */
    private static Verdict compareTopSets(@Nullable LoggedSet current, @Nullable LoggedSet previous) {
        if (current == null || previous == null) {
            return Verdict.SAME;
        }
        LoggedSet now = withWeight(current);
        LoggedSet before = withWeight(previous);
        return beats(now, before) ? Verdict.UP : beats(before, now) ? Verdict.DOWN : Verdict.SAME;
    }

    /** At least as heavy for at least as many reps, and better in one of the two. */
    private static boolean beats(LoggedSet set, LoggedSet other) {
        return set.weightKg() >= other.weightKg() && set.reps() >= other.reps()
                && (set.weightKg() > other.weightKg() || set.reps() > other.reps());
    }

    private static LoggedSet withWeight(LoggedSet set) {
        return set.weightKg() != null ? set : new LoggedSet(set.type(), 0.0, set.reps(), null, null, set.rpe());
    }

    public boolean isImprovement() {
        return verdict == Verdict.UP;
    }

    public boolean hasPrevious() {
        return verdict != Verdict.FIRST;
    }
}
