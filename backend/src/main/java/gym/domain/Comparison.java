package gym.domain;

import java.time.LocalDate;

/** What was lifted now against what was lifted before. Everything about "before" is null the first time. */
public record Comparison(Verdict verdict, Double changePercent, Performance current, Performance previous) {

    public enum Verdict {
        UP,
        SAME,
        DOWN,
        FIRST
    }

    /** The best of one session, or of all sessions in one week. */
    public record Performance(LocalDate date, Double e1rmKg, double volumeKg, LoggedSet topSet) {

        static Performance of(Session session) {
            return new Performance(session.date(), session.e1rmKg(), session.volumeKg(), session.topSet());
        }
    }

    /** Below this it is rounding, not progress: a single extra rep is already worth more than 2%. */
    private static final double NOTICEABLE_PERCENT = 0.1;

    static Comparison between(Performance current, Performance previous) {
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

    static double percentChange(double from, double to) {
        return (to / from - 1) * 100;
    }

    /** For high reps and exercises without weight, where only a set that is better in every way counts as better. */
    private static Verdict compareTopSets(LoggedSet current, LoggedSet previous) {
        if (current == null || previous == null) {
            return Verdict.SAME;
        }
        LoggedSet now = withWeight(current);
        LoggedSet before = withWeight(previous);
        return now.beats(before) ? Verdict.UP : before.beats(now) ? Verdict.DOWN : Verdict.SAME;
    }

    private static LoggedSet withWeight(LoggedSet set) {
        return set.weightKg() != null ? set : new LoggedSet(set.type(), 0.0, set.reps(), null, null, set.rpe());
    }

    boolean isImprovement() {
        return verdict == Verdict.UP;
    }

    boolean hasPrevious() {
        return verdict != Verdict.FIRST;
    }
}
