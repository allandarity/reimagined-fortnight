package gym.routines;

import gym.log.TrainingLog;
import gym.shared.Median;
import java.util.List;

/**
 * How someone's weeks usually look, going by the last two months.
 *
 * @param workouts a week
 * @param perWeekday how often they trained on each day, from Monday
 */
record Habits(int workouts, int[] perWeekday) {

    private static final int WEEKS = 8;

    /** @param routines how many there are, which is the best guess without a full week to go by */
    static Habits in(TrainingLog log, int routines) {
        return new Habits(workoutsPerWeek(log, routines), workoutsPerWeekday(log));
    }

    /** The median of the weeks before the last one, which may still be going. */
    private static int workoutsPerWeek(TrainingLog log, int routines) {
        List<Integer> counts = log.lastWeek().map(last -> log.weeksBefore(last, WEEKS)).orElse(List.of()).stream()
                .map(week -> log.in(week).size()).toList();
        double usual = counts.isEmpty() ? routines : Median.of(counts);
        return (int) Math.clamp(Math.round(usual), 1, 7);
    }

    private static int[] workoutsPerWeekday(TrainingLog log) {
        int[] counts = new int[7];
        if (!log.isEmpty()) {
            log.since(log.lastDay().minusWeeks(WEEKS))
                    .forEach(stored -> counts[stored.date().getDayOfWeek().ordinal()]++);
        }
        return counts;
    }
}
