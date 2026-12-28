package gym.routines;

import gym.exercises.Exercise;
import gym.exercises.ExerciseEntity;
import gym.exercises.ExerciseRepository;
import gym.log.WorkoutRepository;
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

    private final RoutineRepository routines;
    private final WorkoutRepository workouts;
    private final ExerciseRepository exercises;

    PlanRoutines(RoutineRepository routines, WorkoutRepository workouts, ExerciseRepository exercises) {
        this.routines = routines;
        this.workouts = workouts;
        this.exercises = exercises;
    }

    @Transactional
    public SavedRoutine create(UserId user, String name, List<Line> lines) {
        SavedRoutine routine = SavedRoutine.named(name, plan(user, lines));
        if (existing(user, routine.id()).isPresent()) {
            throw new InvalidRequestException("You already have a routine called " + routine.name() + ".");
        }
        save(user, routine);
        return routine;
    }

    /** A learned routine becomes a planned one this way. */
    @Transactional
    public void update(UserId user, UUID id, List<Line> lines) {
        String name = existing(user, id).map(Routine::name).orElseThrow(PlanRoutines::noSuchRoutine);
        save(user, SavedRoutine.named(name, plan(user, lines)));
    }

    @Transactional
    public void delete(UserId user, UUID id) {
        if (routines.delete(user.value(), id) == 0) {
            throw noSuchRoutine();
        }
    }

    private Optional<Routine> existing(UserId user, UUID id) {
        return RoutineFinder.find(workouts.logOf(user), routines.plansOf(user)).stream()
                .filter(routine -> routine.id().equals(id)).findFirst();
    }

    private void save(UserId user, SavedRoutine routine) {
        Map<String, ExerciseEntity> known = exercises.findByUserId(user.value()).stream()
                .collect(Collectors.toMap(ExerciseEntity::name, Function.identity()));
        routines.save(new RoutineEntity(user.value(), routine, known));
    }

    private List<Routine.Planned> plan(UserId user, List<Line> lines) {
        Map<UUID, Exercise> known = exercises.byName(user).values().stream()
                .collect(Collectors.toMap(Exercise::id, Function.identity()));
        return lines.stream().map(line -> {
            Exercise exercise = known.get(line.exerciseId());
            if (exercise == null) {
                throw Exercise.notFound();
            }
            return new Routine.Planned(exercise.name(), line.sets());
        }).toList();
    }

    public static NotFoundException noSuchRoutine() {
        return new NotFoundException("This routine doesn't exist.");
    }
}
