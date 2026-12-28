package gym.routines;

import gym.exercises.MuscleGroup;
import gym.exercises.Muscles;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.muscles.MuscleSets;
import gym.routines.WeekPlan.PlannedLift;
import gym.routines.WeekPlan.PlannedMuscle;
import gym.routines.WeekPlan.PlannedWorkout;
import gym.shared.Week;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Lays out a week: as many workouts as usual, on the usual days, with the routines in turn. Then it moves sets from muscles
 * that get more than they can use to muscles that get too few. A routine that comes back within the week stays the same, so
 * setting it up once is enough.
 */
public final class WeekPlanner {

    private static final int DAYS = 7;
    /** More than about a tenth extra at once is hard to recover from. */
    private static final double MOST_EXTRA_SETS = 0.10;
    private static final int MOST_EXTRA_PER_ROUTINE = 2;
    private static final int MOST_SETS_PER_EXERCISE = 5;
    private static final int FEWEST_SETS_PER_EXERCISE = 2;

    /** One exercise of one routine, while its sets are being decided. */
    private static final class Slot {
        private final RoutineReport routine;
        private final RoutineReport.PlannedLift planned;
        private int sets;

        private Slot(RoutineReport routine, RoutineReport.PlannedLift planned) {
            this.routine = routine;
            this.planned = planned;
            this.sets = planned.sets();
        }

        private boolean isFor(MuscleGroup muscle) {
            return planned.exercise().muscles().primary() == muscle;
        }

        private boolean isUnchanged() {
            return sets == planned.sets();
        }
    }

    private final List<RoutineReport> turns = new ArrayList<>();
    private final List<Slot> slots = new ArrayList<>();

    private WeekPlanner() {
    }

    /**
     * For the week after this one, or after the last one with a workout if that is later.
     *
     * @param routines the ones in use, whose turn it is first
     */
    public static WeekPlan planAfter(LocalDate today, TrainingLog log, List<RoutineReport> routines) {
        Week current = Stream.concat(Stream.of(Week.of(today)), log.lastWeek().stream())
                .max(Comparator.naturalOrder()).orElseThrow();
        if (routines.isEmpty()) {
            return new WeekPlan(current.next(), List.of(), List.of());
        }
        Habits habits = Habits.in(log, routines.size());
        List<Integer> days = usualDays(habits.workouts(), habits.perWeekday());
        WeekPlanner planner = new WeekPlanner();
        planner.takeTurns(routines, stillToCome(current, today, days, log.in(current)), days.size());
        Map<MuscleGroup, Double> usual = planner.setsPerMuscle();
        planner.trim();
        planner.add();
        return planner.result(current.next(), days, usual);
    }

    /** The workouts this week is short of, as far as there is a usual day left to do them on. */
    private static int stillToCome(Week week, LocalDate today, List<Integer> usualDays, List<StoredWorkout> done) {
        long daysLeft = usualDays.stream().map(day -> dayOf(week, day)).filter(day -> !day.isBefore(today))
                .filter(day -> done.stream().noneMatch(workout -> workout.date().equals(day))).count();
        return Math.clamp(usualDays.size() - done.size(), 0, (int) daysLeft);
    }

    /** @param before how many workouts are still to come before the week starts */
    private void takeTurns(List<RoutineReport> routines, int before, int workouts) {
        Deque<RoutineReport> queue = new ArrayDeque<>(routines);
        for (int i = 0; i < before + workouts; i++) {
            RoutineReport next = queue.removeFirst();
            queue.addLast(next);
            if (i >= before) {
                if (!turns.contains(next)) {
                    next.plan().forEach(planned -> slots.add(new Slot(next, planned)));
                }
                turns.add(next);
            }
        }
    }

    /** The days trained on most, and between equals the ones with most rest in between. */
    static List<Integer> usualDays(int count, int[] perWeekday) {
        return IntStream.range(0, 1 << DAYS).filter(days -> Integer.bitCount(days) == count)
                .mapToObj(days -> IntStream.range(0, DAYS).filter(day -> (days & 1 << day) != 0).boxed().toList())
                .min(Comparator.comparingInt((List<Integer> days) -> -days.stream().mapToInt(day -> perWeekday[day]).sum())
                        .thenComparingLong(days -> days.stream().filter(day -> days.contains((day + 1) % DAYS)).count()))
                .orElseThrow();
    }

    private long timesInWeek(Slot slot) {
        return turns.stream().filter(turn -> turn == slot.routine).count();
    }

    private Map<MuscleGroup, Double> setsPerMuscle() {
        Map<MuscleGroup, Double> sets = new EnumMap<>(MuscleGroup.class);
        for (Slot slot : slots) {
            Muscles muscles = slot.planned.exercise().muscles();
            Stream.of(MuscleGroup.values()).filter(MuscleGroup::isTrainedInSets)
                    .filter(muscle -> muscles.shareOfSet(muscle) > 0)
                    .forEach(muscle -> sets.merge(muscle, timesInWeek(slot) * slot.sets * muscles.shareOfSet(muscle),
                            Double::sum));
        }
        return sets;
    }

    private void trim() {
        for (MuscleGroup muscle : setsPerMuscle().keySet()) {
            slots.stream().filter(slot -> slot.isFor(muscle) && slot.sets > FEWEST_SETS_PER_EXERCISE)
                    .sorted(Comparator.comparingInt((Slot slot) -> slot.sets).reversed())
                    .forEach(slot -> {
                        if (setsPerMuscle().get(muscle) > MuscleSets.TARGET_MAX) {
                            slot.sets--;
                        }
                    });
        }
    }

    private void add() {
        long budget = Math.max(MOST_EXTRA_PER_ROUTINE, Math.round(
                slots.stream().mapToLong(slot -> timesInWeek(slot) * slot.planned.sets()).sum() * MOST_EXTRA_SETS));
        while (budget > 0) {
            long left = budget;
            Optional<Slot> neediest = setsPerMuscle().entrySet().stream()
                    .filter(entry -> entry.getKey().hasTarget() && entry.getValue() < MuscleSets.TARGET_MIN)
                    .sorted(Map.Entry.comparingByValue())
                    .flatMap(entry -> roomFor(entry.getKey(), left).stream()).findFirst();
            if (neediest.isEmpty()) {
                return;
            }
            neediest.get().sets++;
            budget -= timesInWeek(neediest.get());
        }
    }

    private Optional<Slot> roomFor(MuscleGroup muscle, long budget) {
        return slots.stream().filter(slot -> slot.isFor(muscle) && slot.isUnchanged())
                .filter(slot -> slot.sets < MOST_SETS_PER_EXERCISE)
                .filter(slot -> timesInWeek(slot) <= budget && addedTo(slot.routine) < MOST_EXTRA_PER_ROUTINE)
                .min(Comparator.comparingInt(slot -> slot.sets));
    }

    private int addedTo(RoutineReport routine) {
        return slots.stream().filter(slot -> slot.routine == routine)
                .mapToInt(slot -> Math.max(0, slot.sets - slot.planned.sets())).sum();
    }

    private WeekPlan result(Week week, List<Integer> days, Map<MuscleGroup, Double> usual) {
        List<PlannedWorkout> workouts = IntStream.range(0, turns.size()).mapToObj(index -> new PlannedWorkout(
                dayOf(week, days.get(index)), turns.get(index).routine(),
                slots.stream().filter(slot -> slot.routine == turns.get(index)).map(slot -> new PlannedLift(
                        slot.planned.exercise(), slot.sets, slot.planned.sets(), slot.planned.lift())).toList())).toList();
        return new WeekPlan(week, workouts, setsPerMuscle().entrySet().stream()
                .map(entry -> new PlannedMuscle(entry.getKey(), entry.getValue(), usual.get(entry.getKey()))).toList());
    }

    private static LocalDate dayOf(Week week, int day) {
        return week.start().plusDays(day);
    }
}
