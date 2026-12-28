package gym.steps;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;
import org.jspecify.annotations.Nullable;

/**
 * The steps of each day next to the goal of that day. A day that wasn't filled in is not in here, as nobody can tell whether it
 * went well.
 *
 * @param days oldest first
 * @param goal the one from now on, null until one is set
 */
public record StepDiary(List<Day> days, @Nullable Integer goal) {

    /** @param goal null when there never was one */
    public record Day(DailySteps entry, @Nullable Integer goal) {

        /** @return null without a goal */
        public @Nullable Boolean reached() {
            return goal == null ? null : entry.steps() >= goal;
        }
    }

    /** @param entries one per day, oldest first */
    static StepDiary of(List<DailySteps> entries, List<StepGoal> goals) {
        NavigableMap<LocalDate, Integer> byStart = new TreeMap<>();
        goals.forEach(goal -> byStart.put(goal.startsOn(), goal.steps()));
        return new StepDiary(entries.stream().map(entry -> new Day(entry, goalOn(entry.date(), byStart))).toList(),
                byStart.isEmpty() ? null : byStart.lastEntry().getValue());
    }

    /** The first goal also goes for the days before it. Otherwise steps from before someone started here would never count. */
    private static @Nullable Integer goalOn(LocalDate day, NavigableMap<LocalDate, Integer> byStart) {
        Map.Entry<LocalDate, Integer> goal = byStart.floorEntry(day);
        if (goal == null) {
            goal = byStart.firstEntry();
        }
        return goal == null ? null : goal.getValue();
    }
}
