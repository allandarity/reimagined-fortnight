package gym.application;

import gym.domain.Exercise;
import gym.domain.InvalidRequestException;
import gym.domain.NotFoundException;
import gym.domain.Routine;
import gym.domain.RoutineStore;
import gym.domain.SavedRoutine;
import gym.domain.UserId;
import gym.domain.WorkoutStore;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlanRoutines {

    /** One line of a plan as it comes in. */
    public record Line(UUID exerciseId, int sets) {
    }

    private final RoutineStore store;
    private final WorkoutStore workouts;
    private final ReviewTraining training;

    PlanRoutines(RoutineStore store, WorkoutStore workouts, ReviewTraining training) {
        this.store = store;
        this.workouts = workouts;
        this.training = training;
    }

    @Transactional
    public SavedRoutine create(UserId user, String name, List<Line> lines) {
        SavedRoutine routine = SavedRoutine.named(name, plan(user, lines));
        if (training.ownLogOf(user).routine(routine.id()).isPresent()) {
            throw new InvalidRequestException("You already have a routine called " + routine.name() + ".");
        }
        store.save(user, routine);
        return routine;
    }

    @Transactional
    public void update(UserId user, UUID id, List<Line> lines) {
        String name = training.ownLogOf(user).routine(id).map(report -> report.routine().name())
                .orElseThrow(PlanRoutines::noSuchRoutine);
        store.save(user, SavedRoutine.named(name, plan(user, lines)));
    }

    @Transactional
    public void delete(UserId user, UUID id) {
        if (!store.delete(user, id)) {
            throw noSuchRoutine();
        }
    }

    private List<Routine.Planned> plan(UserId user, List<Line> lines) {
        Map<UUID, Exercise> exercises = workouts.exercises(user).values().stream()
                .collect(Collectors.toMap(Exercise::id, Function.identity()));
        return lines.stream().map(line -> {
            Exercise exercise = exercises.get(line.exerciseId());
            if (exercise == null) {
                throw ReviewTraining.noSuchExercise();
            }
            return new Routine.Planned(exercise.name(), line.sets());
        }).toList();
    }

    public static NotFoundException noSuchRoutine() {
        return new NotFoundException("This routine doesn't exist.");
    }
}
