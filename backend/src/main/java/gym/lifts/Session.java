package gym.lifts;

import gym.log.LoggedSet;
import gym.log.SetType;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.OptionalDouble;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** All sets of one exercise within one workout. */
public record Session(UUID workoutId, LocalDateTime startedAt, @Nullable String notes, List<LoggedSet> sets) {

    private static final Comparator<LoggedSet> BY_WEIGHT_THEN_REPS =
            Comparator.comparing(LoggedSet::weightKg).thenComparing(LoggedSet::reps);

    public LocalDate date() {
        return startedAt.toLocalDate();
    }

    public List<LoggedSet> workingSets() {
        return sets.stream().filter(LoggedSet::isWorking).toList();
    }

    public Stream<LoggedSet> weightedSets() {
        return sets.stream().filter(LoggedSet::isWeighted);
    }

    /** Drop sets are done tired, so they say little about which weight and reps suit someone. */
    public List<LoggedSet> straightSets() {
        List<LoggedSet> straight = weightedSets().filter(set -> set.type() != SetType.DROPSET).toList();
        return straight.isEmpty() ? weightedSets().toList() : straight;
    }

    /** The heaviest set, or for exercises without weight the one with most reps. Null for cardio. */
    public @Nullable LoggedSet topSet() {
        return weightedSets().max(BY_WEIGHT_THEN_REPS)
                .or(() -> sets.stream().filter(set -> set.isWorking() && set.reps() != null && set.reps() > 0)
                        .max(Comparator.comparing(LoggedSet::reps)))
                .orElse(null);
    }

    /** From the best set of the session, null when no set allows an estimate. */
    public @Nullable Double e1rmKg() {
        return sets.stream().map(OneRepMax::of).filter(Objects::nonNull).max(Comparator.naturalOrder())
                .orElse(null);
    }

    public double volumeKg() {
        return sets.stream().mapToDouble(LoggedSet::volumeKg).sum();
    }

    public int reps() {
        return sets.stream().filter(set -> set.isWorking() && set.reps() != null).mapToInt(LoggedSet::reps).sum();
    }

    public @Nullable Double averageRpe() {
        return averageRpe(sets.stream());
    }

    /** Null when none of them has one. */
    public static @Nullable Double averageRpe(Stream<LoggedSet> sets) {
        OptionalDouble average = sets.filter(set -> set.isWorking() && set.rpe() != null)
                .mapToDouble(LoggedSet::rpe).average();
        return average.isPresent() ? average.getAsDouble() : null;
    }
}
