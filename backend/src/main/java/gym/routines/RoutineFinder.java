package gym.routines;

import gym.log.StoredWorkout;
import gym.shared.Median;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Finds the routines in a training log. People give the workouts of a programme the same name every time, so a name that
 * keeps coming back is a routine, unless it is used for anything. Workouts with a name that says nothing, like the one Hevy
 * gives them, are matched by their exercises: on a year of named workouts, that found the right routine 97% of the time.
 */
final class RoutineFinder {

    private static final Pattern DEFAULT_NAME = Pattern.compile(
            "((early |late )?(morning|midday|afternoon|evening|night) )?workout\\W*", Pattern.CASE_INSENSITIVE);
    private static final int TIMES_TO_BE_A_ROUTINE = 3;
    /** Workouts with one name have at least this much in common. Someone who calls all of them "Gym" stays below it. */
    private static final double ALIKE = 0.25;
    /** Part of the plan when done at least half of the time. */
    private static final double PLANNED_SHARE = 0.5;
    /** Below this a workout has too little in common with any routine. */
    private static final double SAME_ROUTINE = 0.35;
    /** One or two exercises fit almost anywhere. */
    private static final int EXERCISES_TO_MATCH = 3;
    /** Programmes change, so a workout is only matched with what was going on around that time. */
    private static final int WEEKS_TO_LOOK_BACK = 6;

    private RoutineFinder() {
    }

    private record Draft(String name, @Nullable SavedRoutine saved, List<StoredWorkout> named,
                         List<StoredWorkout> matched) {
    }

    /** @param workouts oldest first */
    static List<Routine> find(List<StoredWorkout> workouts, Collection<SavedRoutine> saved) {
        Map<String, Draft> drafts = new LinkedHashMap<>();
        saved.forEach(plan -> drafts.put(Routine.key(plan.name()),
                new Draft(plan.name(), plan, new ArrayList<>(), new ArrayList<>())));
        List<StoredWorkout> unnamed = new ArrayList<>();
        for (StoredWorkout stored : workouts) {
            String title = stored.workout().title();
            String key = Routine.key(title);
            if (hasDefaultName(title) && !drafts.containsKey(key)) {
                unnamed.add(stored);
            } else {
                drafts.computeIfAbsent(key, k -> new Draft(title.strip(), null, new ArrayList<>(), new ArrayList<>()))
                        .named().add(stored);
            }
        }
        // A name used once, or for anything at all, says as little as the one that Hevy gives
        drafts.values().stream().filter(draft -> !isRoutine(draft)).forEach(draft -> unnamed.addAll(draft.named()));
        drafts.values().removeIf(draft -> !isRoutine(draft));
        unnamed.forEach(stored -> match(stored, drafts.values()));
        return drafts.values().stream().map(RoutineFinder::toRoutine).toList();
    }

    private static boolean isLearnable(Draft draft) {
        return draft.named().size() >= TIMES_TO_BE_A_ROUTINE && likeness(draft.named()) >= ALIKE;
    }

    private static boolean isRoutine(Draft draft) {
        return draft.saved() != null || isLearnable(draft);
    }

    /** How much the last few have in common, two at a time: from 0 for nothing to 1 for the same exercises every time. */
    private static double likeness(List<StoredWorkout> workouts) {
        List<List<String>> recent = workouts.reversed().stream().limit(Routine.RECENT_WORKOUTS)
                .map(stored -> stored.workout().exerciseNames()).toList();
        return IntStream.range(0, recent.size()).boxed()
                .flatMap(i -> recent.stream().skip(i + 1L).map(other -> likeness(recent.get(i), other)))
                .mapToDouble(Double::doubleValue).average().orElse(1);
    }

    private static double likeness(List<String> exercises, List<String> others) {
        return 2.0 * exercises.stream().filter(others::contains).count() / (exercises.size() + others.size());
    }

    private static boolean hasDefaultName(String title) {
        return DEFAULT_NAME.matcher(title.strip()).matches();
    }

    private static void match(StoredWorkout stored, Collection<Draft> drafts) {
        List<String> exercises = stored.workout().exerciseNames();
        if (exercises.size() < EXERCISES_TO_MATCH) {
            return;
        }
        Draft best = null;
        double bestScore = SAME_ROUTINE;
        for (Draft draft : drafts) {
            double score = overlap(profile(draft, stored.workout().startedAt()), exercises);
            if (score >= bestScore) {
                best = draft;
                bestScore = score;
            }
        }
        if (best != null) {
            best.matched().add(stored);
        }
    }

    /** What the routine looked like at the time: how often each exercise was part of it, from 0 to 1. */
    private static Map<String, Double> profile(Draft draft, LocalDateTime at) {
        List<StoredWorkout> newestFirst = draft.named().reversed().stream()
                .filter(stored -> stored.workout().startedAt().isBefore(at)).limit(Routine.RECENT_WORKOUTS).toList();
        boolean goingOn = !newestFirst.isEmpty()
                && newestFirst.getFirst().workout().startedAt().isAfter(at.minusWeeks(WEEKS_TO_LOOK_BACK));
        if (goingOn) {
            return shares(newestFirst);
        }
        return draft.saved() == null ? Map.of() : draft.saved().plan().stream()
                .collect(Collectors.toMap(Routine.Planned::exercise, planned -> 1.0));
    }

    private static Map<String, Double> shares(List<StoredWorkout> workouts) {
        Map<String, Double> shares = new HashMap<>();
        workouts.forEach(stored -> stored.workout().exerciseNames()
                .forEach(exercise -> shares.merge(exercise, 1.0 / workouts.size(), Double::sum)));
        return shares;
    }

    /** From 0 for nothing in common to 1 for exactly the exercises that are always part of the routine. */
    private static double overlap(Map<String, Double> profile, List<String> exercises) {
        double shared = exercises.stream().mapToDouble(exercise -> profile.getOrDefault(exercise, 0.0)).sum();
        double routine = profile.values().stream().mapToDouble(Double::doubleValue).sum();
        return 2 * shared / (routine + exercises.size());
    }

    private static Routine toRoutine(Draft draft) {
        List<StoredWorkout> workouts = new ArrayList<>(draft.named());
        workouts.addAll(draft.matched());
        workouts.sort(Comparator.comparing(stored -> stored.workout().startedAt()));
        Set<UUID> matched = draft.matched().stream().map(StoredWorkout::id).collect(Collectors.toSet());
        List<Routine.Planned> plan = draft.saved() != null ? draft.saved().plan()
                : learnedPlan(workouts.reversed().stream().limit(Routine.RECENT_WORKOUTS).toList().reversed());
        return new Routine(Routine.idFor(draft.name()), draft.name(), draft.saved() != null, isLearnable(draft), plan,
                List.copyOf(workouts), matched);
    }

    /** The exercises done at least half of the time, in the usual order and with the usual number of sets. */
    private static List<Routine.Planned> learnedPlan(List<StoredWorkout> recent) {
        Map<String, List<Double>> places = new LinkedHashMap<>();
        Map<String, List<Double>> sets = new HashMap<>();
        for (StoredWorkout stored : recent) {
            List<String> exercises = stored.workout().exerciseNames();
            for (int place = 0; place < exercises.size(); place++) {
                String exercise = exercises.get(place);
                places.computeIfAbsent(exercise, name -> new ArrayList<>()).add((double) place);
                sets.computeIfAbsent(exercise, name -> new ArrayList<>())
                        .add((double) stored.workout().workingSets(exercise).count());
            }
        }
        return places.entrySet().stream()
                .filter(entry -> entry.getValue().size() >= PLANNED_SHARE * recent.size())
                .sorted(Comparator.comparing(entry -> Median.of(entry.getValue())))
                .map(entry -> new Routine.Planned(entry.getKey(),
                        (int) Math.max(1, Math.round(Median.of(sets.get(entry.getKey())))))).toList();
    }
}
