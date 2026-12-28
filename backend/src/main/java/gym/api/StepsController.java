package gym.api;

import gym.api.generated.StepsApi;
import gym.api.generated.model.StepDayDto;
import gym.api.generated.model.StepDiaryDto;
import gym.api.generated.model.StepGoalInputDto;
import gym.api.generated.model.StepsInputDto;
import gym.steps.DailySteps;
import gym.steps.StepDiary;
import gym.steps.StepGoal;
import gym.steps.TrackSteps;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StepsController implements StepsApi {

    private final TrackSteps steps;
    private final CurrentUser user;

    StepsController(TrackSteps steps, CurrentUser user) {
        this.steps = steps;
        this.user = user;
    }

    @Override
    public ResponseEntity<StepDiaryDto> getSteps(@Nullable UUID person) {
        StepDiary diary = steps.diaryOf(user.id(), person);
        return ResponseEntity.ok(new StepDiaryDto(diary.days().stream().map(StepsController::day).toList())
                .goal(diary.goal()));
    }

    @Override
    public ResponseEntity<Void> recordSteps(LocalDate date, StepsInputDto input) {
        steps.record(user.id(), new DailySteps(date, input.getSteps()));
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteSteps(LocalDate date) {
        steps.delete(user.id(), date);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> setStepGoal(StepGoalInputDto input) {
        steps.setGoal(user.id(), new StepGoal(input.getStartsOn(), input.getSteps()));
        return ResponseEntity.noContent().build();
    }

    private static StepDayDto day(StepDiary.Day day) {
        return new StepDayDto(day.entry().date(), day.entry().steps()).goal(day.goal()).reached(day.reached());
    }
}
