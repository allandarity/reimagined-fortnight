package gym.api;

import gym.api.generated.model.ExerciseRefDto;
import gym.api.generated.model.LoggedSetDto;
import gym.api.generated.model.MuscleGroupDto;
import gym.api.generated.model.RepRangeDto;
import gym.api.generated.model.SetTargetDto;
import gym.api.generated.model.SetTypeDto;
import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.exercises.RepRange;
import gym.log.LoggedSet;
import gym.muscles.MuscleSets;
import org.jspecify.annotations.Nullable;

/**
 * The small things that many answers have in common. The classes next to this one turn everything else into what the
 * contract promises. Enums go by value, because the generator changes some constant names.
 */
final class Dtos {

    private Dtos() {
    }

    /** Two decimals are enough for anything on a bar, and spare the reader 66.66666666666667. */
    static @Nullable Double rounded(@Nullable Double value) {
        return value == null ? null : Math.round(value * 100) / 100.0;
    }

    static MuscleGroupDto muscle(MuscleGroup muscle) {
        return MuscleGroupDto.fromValue(muscle.name());
    }

    static ExerciseRefDto exerciseRef(Exercise exercise) {
        return new ExerciseRefDto(exercise.id(), exercise.name(), muscle(exercise.muscles().primary()));
    }

    static @Nullable RepRangeDto repRange(@Nullable RepRange range) {
        return range == null ? null : new RepRangeDto(range.min(), range.max());
    }

    static @Nullable LoggedSetDto set(@Nullable LoggedSet set) {
        return set == null ? null : new LoggedSetDto(SetTypeDto.fromValue(set.type().name()))
                .weightKg(rounded(set.weightKg())).reps(set.reps()).distanceKm(rounded(set.distanceKm()))
                .durationSeconds(set.durationSeconds()).rpe(set.rpe());
    }

    static SetTargetDto setTarget() {
        return new SetTargetDto(MuscleSets.TARGET_MIN, MuscleSets.TARGET_MAX);
    }
}
