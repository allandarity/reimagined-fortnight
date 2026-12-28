package gym.api;

import gym.api.generated.RoutinesApi;
import gym.api.generated.model.NewRoutineDto;
import gym.api.generated.model.PlannedSetsDto;
import gym.api.generated.model.RoutineDetailDto;
import gym.api.generated.model.RoutineOverviewDto;
import gym.api.generated.model.RoutinePlanDto;
import gym.api.generated.model.RoutineRefDto;
import gym.api.generated.model.WeekPlanDto;
import gym.routines.PlanRoutines;
import gym.routines.SavedRoutine;
import gym.training.ReviewTraining;
import gym.training.Training;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RoutinesController implements RoutinesApi {

    private final ReviewTraining training;
    private final PlanRoutines routines;
    private final CurrentUser user;
    private final Clock clock;

    RoutinesController(ReviewTraining training, PlanRoutines routines, CurrentUser user, Clock clock) {
        this.training = training;
        this.routines = routines;
        this.user = user;
        this.clock = clock;
    }

    @Override
    public ResponseEntity<RoutineOverviewDto> listRoutines(@Nullable UUID person) {
        return ResponseEntity.ok(RoutineDtos.routineOverview(training.of(user.id(), person).routines()));
    }

    @Override
    public ResponseEntity<WeekPlanDto> getNextWeek(@Nullable UUID person, @Nullable LocalDate today) {
        return ResponseEntity.ok(RoutineDtos.weekPlan(training.of(user.id(), person)
                .nextWeek(today != null ? today : LocalDate.now(clock))));
    }

    @Override
    public ResponseEntity<RoutineDetailDto> getRoutine(UUID id, @Nullable UUID person) {
        Training theirs = training.of(user.id(), person);
        return ResponseEntity.ok(theirs.routines().find(id).map(report -> RoutineDtos.routineDetail(theirs, report))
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
