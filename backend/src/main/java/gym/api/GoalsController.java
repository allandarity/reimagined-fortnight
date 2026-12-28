package gym.api;

import static gym.api.Dtos.rounded;

import gym.api.generated.GoalsApi;
import gym.api.generated.model.GoalDto;
import gym.api.generated.model.GoalInputDto;
import gym.goals.Goal;
import gym.goals.GoalProgress;
import gym.goals.SetGoals;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class GoalsController implements GoalsApi {

    private final SetGoals goals;
    private final CurrentUser user;

    GoalsController(SetGoals goals, CurrentUser user) {
        this.goals = goals;
        this.user = user;
    }

    @Override
    public ResponseEntity<List<GoalDto>> getGoals(@Nullable UUID person) {
        return ResponseEntity.ok(goals.of(user.id(), person).stream().map(GoalsController::goal).toList());
    }

    @Override
    public ResponseEntity<Void> setGoal(GoalInputDto input) {
        goals.set(user.id(), new Goal(UUID.randomUUID(), input.getExerciseId(), input.getWeightKg(), input.getReps(),
                input.getMonths(), input.getStartsOn()));
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteGoal(UUID id) {
        goals.delete(user.id(), id);
        return ResponseEntity.noContent().build();
    }

    private static GoalDto goal(GoalProgress progress) {
        Goal goal = progress.goal();
        return new GoalDto(goal.id(), rounded(goal.weightKg()), goal.months(), goal.startsOn(), goal.dueOn(),
                rounded(progress.targetKg()))
                .exercise(progress.exercise() == null ? null : Dtos.exerciseRef(progress.exercise()))
                .reps(goal.reps())
                .startKg(rounded(progress.startKg()))
                .currentKg(rounded(progress.currentKg()))
                .reachedOn(progress.reachedOn());
    }
}
