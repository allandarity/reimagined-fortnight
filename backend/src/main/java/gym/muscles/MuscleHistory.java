package gym.muscles;

import gym.exercises.MuscleGroup;
import gym.lifts.Lift;
import gym.lifts.Lifts;
import gym.log.StoredWorkout;
import gym.log.TrainingLog;
import gym.shared.Week;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** Sets per muscle over the weeks, and lately against before. */
public record MuscleHistory(List<Week> weeks, List<TrainedMuscle> muscles) {

    /**
     * @param sets per week, in the order of the weeks
     * @param recentSets a week, over the last four weeks up to the last workout
     * @param earlierSets a week, over the part of the period before that, or null when there is none
     * @param exercises what the recent sets were done with, most sets first
     * @param lastLift the last one with this as its main muscle, or null when there never was one
     */
    public record TrainedMuscle(MuscleGroup muscle, List<Double> sets, double recentSets, @Nullable Double earlierSets,
                                List<Contribution> exercises, @Nullable Lift lastLift) {
    }

    /** @param sets a week for this muscle */
    public record Contribution(Lift lift, double sets) {
    }

    static MuscleHistory of(List<Week> weeks, TrainingLog log, Lifts lifts, MuscleSets muscles) {
        if (weeks.isEmpty()) {
            return new MuscleHistory(weeks, List.of());
        }
        LocalDate start = weeks.getFirst().start();
        LocalDate recentFrom = log.recentFrom();
        List<Map<MuscleGroup, Double>> perWeek = weeks.stream().map(muscles::in).toList();
        Map<MuscleGroup, Double> earlier = muscles.in(log.since(start).stream()
                .filter(stored -> stored.date().isBefore(recentFrom)).toList());
        double weeksEarlier = ChronoUnit.DAYS.between(start, recentFrom) / 7.0;
        return new MuscleHistory(weeks, Stream.of(MuscleGroup.values())
                .filter(muscle -> muscle.hasTarget() || perWeek.stream().anyMatch(week -> week.containsKey(muscle)))
                .map(muscle -> new TrainedMuscle(muscle,
                        perWeek.stream().map(week -> week.getOrDefault(muscle, 0.0)).toList(),
                        muscles.recently(muscle),
                        weeksEarlier < 1 ? null : earlier.getOrDefault(muscle, 0.0) / weeksEarlier,
                        contributions(muscle, log.recent(), lifts), lastLift(muscle, lifts))).toList());
    }

    private static @Nullable Lift lastLift(MuscleGroup muscle, Lifts lifts) {
        return lifts.all().stream().filter(lift -> lift.exercise().muscles().primary() == muscle)
                .max(Comparator.comparing(Lift::lastTrained)).orElse(null);
    }

    private static List<Contribution> contributions(MuscleGroup muscle, List<StoredWorkout> recent, Lifts lifts) {
        return lifts.all().stream().filter(lift -> lift.exercise().muscles().shareOfSet(muscle) > 0).map(lift -> {
            long sets = recent.stream()
                    .mapToLong(stored -> stored.workout().workingSets(lift.exercise().name()).count()).sum();
            return new Contribution(lift,
                    sets * lift.exercise().muscles().shareOfSet(muscle) / TrainingLog.RECENT_WEEKS);
        }).filter(contribution -> contribution.sets() > 0)
                .sorted(Comparator.comparing(Contribution::sets).reversed()).toList();
    }
}
