package gym.lifts;

import gym.log.LoggedSet;
import gym.log.TrainingLog;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Weight times reps of one lift, now against before.
 *
 * @param recent the last four weeks of the log
 * @param before the four weeks before those, or null when the log doesn't go back that far
 * @param sessionBeforeKg null when there was only one session
 */
public record LiftVolume(Block recent, @Nullable Block before, double lastSessionKg, @Nullable Double sessionBeforeKg) {

    private static final int WEEKS = TrainingLog.RECENT_WEEKS;

    /** Averages a week, over the working sets with a weight. */
    public record Block(double volumeKg, double sets, double reps) {

        private static Block of(List<Session> sessions, LocalDate from, LocalDate until) {
            List<LoggedSet> sets = sessions.stream()
                    .filter(session -> !session.date().isBefore(from) && session.date().isBefore(until))
                    .flatMap(Session::weightedSets).toList();
            return new Block(sets.stream().mapToDouble(LoggedSet::volumeKg).sum() / WEEKS, (double) sets.size() / WEEKS,
                    sets.stream().mapToDouble(LoggedSet::reps).sum() / WEEKS);
        }
    }

    /**
     * @param firstDay of the whole log, like lastDay, so that a lift that was dropped shows up as less volume
     */
    static LiftVolume of(List<Session> sessions, LocalDate firstDay, LocalDate lastDay) {
        LocalDate recentFrom = lastDay.minusWeeks(WEEKS).plusDays(1);
        LocalDate beforeFrom = recentFrom.minusWeeks(WEEKS);
        return new LiftVolume(Block.of(sessions, recentFrom, lastDay.plusDays(1)),
                firstDay.isAfter(beforeFrom) ? null : Block.of(sessions, beforeFrom, recentFrom),
                sessions.getLast().volumeKg(),
                sessions.size() < 2 ? null : sessions.get(sessions.size() - 2).volumeKg());
    }

    /** Null when there is nothing to compare with. */
    public @Nullable Double changePercent() {
        return before == null || before.volumeKg == 0 ? null
                : Comparison.percentChange(before.volumeKg, recent.volumeKg);
    }
}
