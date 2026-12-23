package gym.domain;

import gym.domain.WeekPlan.PlannedLift;
import gym.domain.WeekPlan.PlannedMuscle;
import gym.domain.WeekPlan.PlannedWorkout;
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
 * that get more than they can use to muscles that get too few.
 */
final class WeekPlanner {

    private static final int DAYS = 7;
    /** More than about a tenth extra at once is hard to recover from. */
    private static final double MOST_EXTRA_SETS = 0.10;
    private static final int MOST_EXTRA_PER_WORKOUT = 2;
    private static final int MOST_SETS_PER_EXERCISE = 5;
    private static final int FEWEST_SETS_PER_EXERCISE = 2;

    /** One exercise in one workout of the week, while its sets are being decided. */
    private static final class Slot {
        private final int workout;
        private final RoutineReport.PlannedLift planned;
        private int sets;

        private Slot(int workout, RoutineReport.PlannedLift planned) {
            this.workout = workout;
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
     * @param routines the ones in use, whose turn it is first
     * @param before how many workouts are still to come before the week starts
     * @param perWeekday how often someone trained on each day lately, from Monday
     */
    static WeekPlan plan(Week week, List<RoutineReport> routines, int before, int workouts, int[] perWeekday) {
        if (routines.isEmpty()) {
            return new WeekPlan(week, List.of(), List.of());
        }
        WeekPlanner planner = new WeekPlanner();
        planner.takeTurns(routines, before, workouts);
        Map<MuscleGroup, Double> usual = planner.setsPerMuscle();
        planner.trim();
        planner.add();
        return planner.result(week, usualDays(workouts, perWeekday), usual);
    }

    private void takeTurns(List<RoutineReport> routines, int before, int workouts) {
        Deque<RoutineReport> queue = new ArrayDeque<>(routines);
        for (int i = 0; i < before + workouts; i++) {
            RoutineReport next = queue.removeFirst();
            queue.addLast(next);
            if (i >= before) {
                next.plan().forEach(planned -> slots.add(new Slot(turns.size(), planned)));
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

    private Map<MuscleGroup, Double> setsPerMuscle() {
        Map<MuscleGroup, Double> sets = new EnumMap<>(MuscleGroup.class);
        for (Slot slot : slots) {
            Muscles muscles = slot.planned.exercise().muscles();
            Stream.of(MuscleGroup.values()).filter(MuscleGroup::isTrainedInSets)
                    .filter(muscle -> muscles.shareOfSet(muscle) > 0)
                    .forEach(muscle -> sets.merge(muscle, slot.sets * muscles.shareOfSet(muscle), Double::sum));
        }
        return sets;
    }

    private void trim() {
        for (MuscleGroup muscle : setsPerMuscle().keySet()) {
            slots.stream().filter(slot -> slot.isFor(muscle) && slot.sets > FEWEST_SETS_PER_EXERCISE)
                    .sorted(Comparator.comparingInt((Slot slot) -> slot.sets).reversed())
                    .forEach(slot -> {
                        if (setsPerMuscle().get(muscle) > WeekReport.TARGET_SETS_MAX) {
                            slot.sets--;
                        }
                    });
        }
    }

    private void add() {
        long budget = Math.max(MOST_EXTRA_PER_WORKOUT,
                Math.round(slots.stream().mapToInt(slot -> slot.planned.sets()).sum() * MOST_EXTRA_SETS));
        for (long i = 0; i < budget; i++) {
            Optional<Slot> neediest = setsPerMuscle().entrySet().stream()
                    .filter(entry -> entry.getKey().hasTarget() && entry.getValue() < WeekReport.TARGET_SETS_MIN)
                    .sorted(Map.Entry.comparingByValue())
                    .flatMap(entry -> roomFor(entry.getKey()).stream()).findFirst();
            if (neediest.isEmpty()) {
                return;
            }
            neediest.get().sets++;
        }
    }

    private Optional<Slot> roomFor(MuscleGroup muscle) {
        return slots.stream().filter(slot -> slot.isFor(muscle) && slot.isUnchanged())
                .filter(slot -> slot.sets < MOST_SETS_PER_EXERCISE)
                .filter(slot -> addedTo(slot.workout) < MOST_EXTRA_PER_WORKOUT)
                .min(Comparator.comparingInt(slot -> slot.sets));
    }

    private int addedTo(int workout) {
        return slots.stream().filter(slot -> slot.workout == workout)
                .mapToInt(slot -> Math.max(0, slot.sets - slot.planned.sets())).sum();
    }

    private WeekPlan result(Week week, List<Integer> days, Map<MuscleGroup, Double> usual) {
        List<PlannedWorkout> workouts = IntStream.range(0, turns.size()).mapToObj(index -> new PlannedWorkout(
                dayOf(week, days.get(index)), turns.get(index).routine(),
                slots.stream().filter(slot -> slot.workout == index).map(slot -> new PlannedLift(
                        slot.planned.exercise(), slot.sets, slot.planned.sets(), slot.planned.lift())).toList())).toList();
        return new WeekPlan(week, workouts, setsPerMuscle().entrySet().stream()
                .map(entry -> new PlannedMuscle(entry.getKey(), entry.getValue(), usual.get(entry.getKey()))).toList());
    }

    private static LocalDate dayOf(Week week, int day) {
        return week.start().plusDays(day);
    }
}
