package gym.imports;

import gym.exercises.MuscleGroup;
import gym.lifts.Lift;
import gym.lifts.NextTarget.Reason;
import gym.lifts.Trend;
import gym.log.StoredWorkout;
import gym.routines.RoutineReport;
import gym.shared.Median;
import gym.training.Training;
import java.nio.file.Path;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Numbers to add up over many logs: "trends" per log, or "backtest" of what is suggested against what was done next. */
public final class AdhocNumbers {

    private static final Set<Reason> READY = Set.of(Reason.TOP_OF_RANGE, Reason.FELT_EASY, Reason.STUCK);

    private AdhocNumbers() {
    }

    public static void main(String[] args) throws Exception {
        if (args[0].equals("names")) {
            names(AdhocExperiment.load(Path.of(args[1])), AdhocExperiment.load(Path.of(args[2])));
            return;
        }
        for (String file : List.of(args).subList(1, args.length)) {
            Training training = AdhocExperiment.load(Path.of(file));
            if (args[0].equals("trends")) {
                trends(file, training);
            } else {
                backtest(training);
            }
        }
    }

    /** Of the workouts that got another name, how many still end up in the routine they were really from? */
    private static void names(Training real, Training altered) {
        int renamed = 0;
        int right = 0;
        int wrong = 0;
        for (StoredWorkout stored : real.log().workouts()) {
            String title = stored.workout().title();
            String now = altered.log().workout(stored.id()).orElseThrow().workout().title();
            if (!title.equals(now)) {
                renamed++;
                var routine = altered.routines().of(altered.log().workout(stored.id()).orElseThrow());
                right += routine != null && routine.name().equals(title) ? 1 : 0;
                wrong += routine != null && !routine.name().equals(title) ? 1 : 0;
            }
        }
        System.out.printf("renamed %d: right routine %d, another %d, none %d%n", renamed, right, wrong, renamed - right - wrong);
    }

    private static void trends(String file, Training training) {
        List<Lift> lifts = training.lifts().current();
        StringBuilder line = new StringBuilder(Path.of(file).getFileName().toString().replace(".csv", ""));
        line.append('\t').append(lifts.size());
        for (Trend trend : List.of(Trend.NEW, Trend.CLIMBING, Trend.HOLDING, Trend.SLIPPING)) {
            line.append('\t').append(lifts.stream().filter(lift -> lift.progress().trend() == trend).count());
        }
        var last = training.workouts().all();
        var recent = last.subList(Math.max(0, last.size() - 40), last.size());
        line.append('\t').append(recent.stream().mapToInt(each -> each.liftsCompared()).sum());
        line.append('\t').append(recent.stream().mapToInt(each -> each.liftsImproved()).sum());
        line.append('\t').append(lifts.stream().filter(l -> l.nextTarget() != null && l.nextTarget().reason() == Reason.STUCK).count());
        System.out.println(line);
    }

    /** What the Week page offers without a routine: eight lifts, those ready for more weight first. */
    private static List<Lift> nextLifts(Training before) {
        return before.lifts().current().stream().filter(lift -> lift.nextTarget() != null)
                .sorted(Comparator.comparing((Lift lift) -> READY.contains(lift.nextTarget().reason())).reversed())
                .limit(8).toList();
    }

    /** The muscles that are rested and furthest behind, with the lift for them that was done longest ago. */
    static List<Lift> nextSession(Training before, java.time.LocalDate day) {
        Map<MuscleGroup, Double> week = before.muscles().in(before.log().since(day.minusDays(6)));
        Map<MuscleGroup, Double> behind = new EnumMap<>(MuscleGroup.class);
        List<Lift> known = before.lifts().current().stream().filter(lift -> lift.nextTarget() != null).toList();
        for (Lift lift : known) {
            MuscleGroup muscle = lift.exercise().muscles().primary();
            boolean rested = before.lifts().all().stream().filter(l -> l.exercise().muscles().primary() == muscle)
                    .noneMatch(l -> l.lastTrained().isAfter(day.minusDays(2)));
            if (rested && muscle.hasTarget()) {
                behind.putIfAbsent(muscle, Math.clamp(before.muscles().recently(muscle), 10, 20) - week.getOrDefault(muscle, 0.0));
            }
        }
        int size = (int) Median.of(before.workouts().all().reversed().stream().limit(10).map(each -> each.exercises()).toList());
        List<Lift> picked = new ArrayList<>();
        while (picked.size() < size && !behind.isEmpty()) {
            MuscleGroup muscle = behind.entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow().getKey();
            var next = known.stream().filter(lift -> lift.exercise().muscles().primary() == muscle && !picked.contains(lift))
                    .max(Comparator.comparingLong((Lift lift) -> lift.sessions().stream()
                                    .filter(s -> s.date().isAfter(day.minusWeeks(6))).count())
                            .thenComparing(Lift::lastTrained, Comparator.reverseOrder()));
            if (next.isEmpty()) {
                behind.remove(muscle);
                continue;
            }
            picked.add(next.get());
            for (MuscleGroup each : List.copyOf(behind.keySet())) {
                behind.merge(each, -3 * next.get().exercise().muscles().shareOfSet(each), Double::sum);
            }
        }
        return picked;
    }

    private static void backtest(Training whole) {
        List<StoredWorkout> all = whole.log().workouts();
        Map<String, gym.exercises.Exercise> exercises = new HashMap<>();
        whole.lifts().all().forEach(lift -> exercises.put(lift.exercise().name(), lift.exercise()));
        Map<String, List<double[]>> results = new java.util.TreeMap<>();
        for (int i = 25; i < all.size(); i++) {
            StoredWorkout actual = all.get(i);
            Training before = new Training(all.subList(0, i), exercises, List.of());
            Set<String> done = Set.copyOf(actual.workout().exerciseNames());
            Set<MuscleGroup> trained = done.stream().map(name -> exercises.get(name).muscles().primary()).collect(Collectors.toSet());
            String period = actual.date().getYear() == 2025 ? "2025 unnamed" : "2026 named  ";
            var routine = before.routines().inTurn().stream().findFirst();
            if (routine.isPresent()) {
                score(results, period + " routine in turn", before, actual, done, trained, routine.get().plan().stream()
                        .map(RoutineReport.PlannedLift::lift).toList());
            }
            score(results, period + " list of 8 lifts", before, actual, done, trained, nextLifts(before));
            score(results, period + " rested muscles ", before, actual, done, trained, nextSession(before, actual.date()));
        }
        results.forEach((name, rows) -> System.out.printf(
                "%s: n=%d, suggested %.1f, of those done that day %.0f%%, right muscle %.0f%%, muscle trained the day before %.0f%%, muscles covered %.1f%n",
                name, rows.size(), mean(rows, 0), 100 * mean(rows, 1), 100 * mean(rows, 2), 100 * mean(rows, 3), mean(rows, 4)));
    }

    private static double mean(List<double[]> rows, int column) {
        return rows.stream().mapToDouble(row -> row[column]).average().orElse(0);
    }

    private static void score(Map<String, List<double[]>> results, String name, Training before, StoredWorkout actual,
                              Set<String> done, Set<MuscleGroup> trained, List<Lift> suggested) {
        if (suggested.isEmpty()) {
            return;
        }
        double n = suggested.size();
        results.computeIfAbsent(name, key -> new ArrayList<>()).add(new double[] {n,
                suggested.stream().filter(lift -> done.contains(lift.exercise().name())).count() / n,
                suggested.stream().filter(lift -> trained.contains(lift.exercise().muscles().primary())).count() / n,
                suggested.stream().filter(lift -> before.lifts().all().stream()
                        .filter(l -> l.exercise().muscles().primary() == lift.exercise().muscles().primary())
                        .anyMatch(l -> ChronoUnit.DAYS.between(l.lastTrained(), actual.date()) <= 1)).count() / n,
                suggested.stream().map(lift -> lift.exercise().muscles().primary()).distinct().count()});
    }
}
