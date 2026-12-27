package gym.routines;

import gym.exercises.Exercise;
import gym.exercises.ExerciseStore;
import gym.log.WorkoutStore;
import gym.shared.InvalidRequestException;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sets up routines by hand, and changes or forgets them. */
@Service
public class PlanRoutines {

    /** One line of a plan as it comes in. */
    public record Line(UUID exerciseId, int sets) {
    }

    private final RoutineStore store;
    private final WorkoutStore workouts;
    private final ExerciseStore exercises;

    PlanRoutines(RoutineStore store, WorkoutStore workouts, ExerciseStore exercises) {
        this.store = store;
        this.workouts = workouts;
        this.exercises = exercises;
    }

    @Transactional
    public SavedRoutine create(UserId user, String name, List<Line> lines) {
        SavedRoutine routine = SavedRoutine.named(name, plan(user, lines));
        if (existing(user, routine.id()).isPresent()) {
            throw new InvalidRequestException("You already have a routine called " + routine.name() + ".");
        }
        store.save(user, routine);
        return routine;
    }

    /** A learned routine becomes a planned one this way. */
    @Transactional
    public void update(UserId user, UUID id, List<Line> lines) {
        String name = existing(user, id).map(Routine::name).orElseThrow(PlanRoutines::noSuchRoutine);
        store.save(user, SavedRoutine.named(name, plan(user, lines)));
    }

    @Transactional
    public void delete(UserId user, UUID id) {
        if (!store.delete(user, id)) {
            throw noSuchRoutine();
        }
    }

    private Optional<Routine> existing(UserId user, UUID id) {
        return RoutineFinder.find(workouts.all(user), store.all(user)).stream()
                .filter(routine -> routine.id().equals(id)).findFirst();
    }

    private List<Routine.Planned> plan(UserId user, List<Line> lines) {
        Map<UUID, Exercise> known = exercises.all(user).values().stream()
                .collect(Collectors.toMap(Exercise::id, Function.identity()));
        return lines.stream().map(line -> {
            Exercise exercise = known.get(line.exerciseId());
            if (exercise == null) {
                throw ExerciseStore.noSuchExercise();
            }
            return new Routine.Planned(exercise.name(), line.sets());
        }).toList();
    }

    public static NotFoundException noSuchRoutine() {
        return new NotFoundException("This routine doesn't exist.");
    }
}
