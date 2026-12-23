package gym.api;

import gym.api.generated.RoutinesApi;
import gym.api.generated.model.NewRoutineDto;
import gym.api.generated.model.PlannedSetsDto;
import gym.api.generated.model.RoutineDetailDto;
import gym.api.generated.model.RoutineOverviewDto;
import gym.api.generated.model.RoutinePlanDto;
import gym.api.generated.model.RoutineRefDto;
import gym.api.generated.model.WeekPlanDto;
import gym.application.PlanRoutines;
import gym.application.ReviewTraining;
import gym.domain.Routine;
import gym.domain.SavedRoutine;
import gym.domain.TrainingLog;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RoutinesController implements RoutinesApi {

    private final ReviewTraining training;
    private final PlanRoutines routines;
    private final CurrentUser user;

    RoutinesController(ReviewTraining training, PlanRoutines routines, CurrentUser user) {
        this.training = training;
        this.routines = routines;
        this.user = user;
    }

    @Override
    public ResponseEntity<RoutineOverviewDto> listRoutines(UUID person) {
        TrainingLog log = training.logOf(user.id(), person);
        return ResponseEntity.ok(new RoutineOverviewDto(log.routines().stream().map(Dtos::routine).toList())
                .nextId(log.nextRoutine().map(Routine::id).orElse(null)));
    }

    @Override
    public ResponseEntity<WeekPlanDto> getNextWeek(UUID person) {
        return ResponseEntity.ok(Dtos.weekPlan(training.logOf(user.id(), person).planWeekAfter(LocalDate.now())));
    }

    @Override
    public ResponseEntity<RoutineDetailDto> getRoutine(UUID id, UUID person) {
        return ResponseEntity.ok(training.logOf(user.id(), person).routineDetail(id).map(Dtos::routineDetail)
                .orElseThrow(PlanRoutines::noSuchRoutine));
    }

    @Override
    public ResponseEntity<RoutineRefDto> createRoutine(NewRoutineDto input) {
        SavedRoutine routine = routines.create(user.id(), input.getName(), lines(input.getExercises()));
        return ResponseEntity.status(HttpStatus.CREATED).body(new RoutineRefDto(routine.id(), routine.name()));
    }

    @Override
    public ResponseEntity<Void> updateRoutine(UUID id, RoutinePlanDto plan) {
        routines.update(user.id(), id, lines(plan.getExercises()));
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteRoutine(UUID id) {
        routines.delete(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    private static List<PlanRoutines.Line> lines(List<PlannedSetsDto> exercises) {
        return exercises.stream().map(line -> new PlanRoutines.Line(line.getExerciseId(), line.getSets())).toList();
    }
}
