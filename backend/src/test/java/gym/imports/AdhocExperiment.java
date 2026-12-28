package gym.imports;

import gym.exercises.Exercise;
import gym.exercises.MuscleGuess;
import gym.lifts.Lift;
import gym.lifts.NextTarget;
import gym.lifts.Trend;
import gym.log.StoredWorkout;
import gym.log.Workout;
import gym.muscles.MuscleHistory;
import gym.muscles.MuscleSets;
import gym.routines.RoutineReport;
import gym.routines.WeekPlan;
import gym.training.Training;
import gym.workouts.WorkoutSummary;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** What the app would say about an export, in one block of text per file. For trying out logs, not a test. */
public final class AdhocExperiment {

    private static final double SHORT = MuscleSets.TARGET_MIN - 1;

    private AdhocExperiment() {
    }

    public static void main(String[] files) throws Exception {
        for (String file : files) {
            print(Path.of(file));
        }
    }

    static Training load(Path file) throws Exception {
        List<Workout> workouts;
        try (InputStream in = Files.newInputStream(file)) {
            workouts = new HevyCsvParser().parse(in).workouts();
        }
        Map<String, Exercise> exercises = new LinkedHashMap<>();
        workouts.stream().flatMap(workout -> workout.exerciseNames().stream()).distinct().forEach(name ->
                exercises.put(name, new Exercise(id(name), name, MuscleGuess.forExercise(name), false, null)));
        return new Training(workouts.stream()
                .map(workout -> new StoredWorkout(id(workout.startedAt().toString()), workout)).toList(), exercises, List.of());
    }

    private static UUID id(String text) {
        return UUID.nameUUIDFromBytes(text.getBytes(StandardCharsets.UTF_8));
    }

    private static void print(Path file) throws Exception {
        Training training = load(file);
        List<WorkoutSummary> all = training.workouts().all();
        List<WorkoutSummary> last = all.subList(Math.max(0, all.size() - 40), all.size());
        System.out.printf("%n== %s: %d workouts%n", file.getFileName(), all.size());

        List<RoutineReport> routines = training.routines().all();
        System.out.printf("routines: %d, in use: %s%n", routines.size(), routines.stream().filter(RoutineReport::current)
                .map(each -> "%s (%dx, plan of %d)".formatted(each.routine().name(), each.routine().workouts().size(),
                        each.plan().size())).collect(Collectors.joining(", ")));
        System.out.printf("last 40 workouts in a routine: %d, of which matched by exercises %d%n",
                last.stream().filter(each -> each.routine() != null).count(),
                last.stream().filter(WorkoutSummary::isRoutineMatched).count());
        System.out.printf("next up: %s%n", training.routines().inTurn().stream().findFirst()
                .map(each -> each.routine().name() + " " + each.plan().stream().map(p -> p.exercise().name()).toList())
                .orElse("nothing, so a list of lifts"));
        WeekPlan plan = training.nextWeek(training.log().lastDay());
        System.out.printf("next week: %s%n", plan.workouts().stream().map(each -> each.routine().name() + " "
                + each.lifts().stream().mapToInt(WeekPlan.PlannedLift::sets).sum()).toList());

        List<Lift> lifts = training.lifts().current();
        Map<Trend, Long> trends = lifts.stream()
                .collect(Collectors.groupingBy(lift -> lift.progress().trend(), TreeMap::new, Collectors.counting()));
        Map<NextTarget.Reason, Long> reasons = lifts.stream().filter(lift -> lift.nextTarget() != null)
                .collect(Collectors.groupingBy(lift -> lift.nextTarget().reason(), TreeMap::new, Collectors.counting()));
        System.out.printf("lifts of the last six weeks: %d, trends %s%n  targets %s%n", lifts.size(), trends, reasons);
        System.out.printf("sessions of a lift in the last 6 weeks: %s%n", lifts.stream()
                .map(lift -> lift.sessions().stream()
                        .filter(s -> s.date().isAfter(training.log().lastDay().minusWeeks(6))).count())
                .collect(Collectors.groupingBy(n -> n >= 6 ? "6+" : n >= 3 ? "3-5" : "1-2", TreeMap::new, Collectors.counting())));

        int compared = last.stream().mapToInt(WorkoutSummary::liftsCompared).sum();
        System.out.printf("last 40 workouts: %d lifts, %d compared, %d better (%d%%), %d records%n",
                last.stream().mapToInt(WorkoutSummary::exercises).sum(), compared,
                last.stream().mapToInt(WorkoutSummary::liftsImproved).sum(),
                compared == 0 ? 0 : 100 * last.stream().mapToInt(WorkoutSummary::liftsImproved).sum() / compared,
                last.stream().mapToInt(WorkoutSummary::records).sum());

        MuscleHistory muscles = training.muscles().history(13);
        System.out.printf("muscles short: %s%n", muscles.muscles().stream()
                .filter(each -> each.muscle().hasTarget() && each.recentSets() <= SHORT)
                .map(each -> "%s %.1f (%s)".formatted(each.muscle(), each.recentSets(), tip(each, plan))).toList());
    }

    /** The branches of moreSets() in Improve.tsx. */
    private static String tip(MuscleHistory.TrainedMuscle row, WeekPlan plan) {
        if (row.recentSets() == 0) {
            return "add an exercise";
        }
        Stream<WeekPlan.PlannedLift> planned = plan.workouts().stream().flatMap(workout -> workout.lifts().stream());
        if (planned.anyMatch(lift -> lift.exercise().muscles().primary() == row.muscle() && lift.sets() != lift.usualSets())) {
            return "from the plan";
        }
        if (plan.muscles().stream().anyMatch(each -> each.muscle() == row.muscle() && each.sets() >= MuscleSets.TARGET_MIN)) {
            return "do all sets of the plan";
        }
        return row.exercises().stream().filter(each -> each.lift().exercise().muscles().primary() == row.muscle())
                .findFirst().map(each -> "+1 set of " + each.lift().exercise().name()).orElse("add an exercise");
    }
}
