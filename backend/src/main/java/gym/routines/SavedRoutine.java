package gym.routines;

import gym.shared.InvalidRequestException;
import java.util.List;
import java.util.UUID;

/** A plan that someone set up by hand. */
public record SavedRoutine(UUID id, String name, List<Routine.Planned> plan) {

    public SavedRoutine {
        if (name.isBlank()) {
            throw new InvalidRequestException("Give the routine a name.");
        }
        if (plan.stream().map(Routine.Planned::exercise).distinct().count() < plan.size()) {
            throw new InvalidRequestException("An exercise can only be in a routine once.");
        }
    }

    public static SavedRoutine named(String name, List<Routine.Planned> plan) {
        return new SavedRoutine(Routine.idFor(name), name.strip(), plan);
    }
}
