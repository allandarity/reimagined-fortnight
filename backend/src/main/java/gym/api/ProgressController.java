package gym.api;

import gym.api.generated.ProgressApi;
import gym.api.generated.model.LiftStatusDto;
import gym.api.generated.model.MuscleHistoryDto;
import gym.api.generated.model.WeekReportDto;
import gym.api.generated.model.WeekTotalsDto;
import gym.shared.Week;
import gym.training.ReviewTraining;
import gym.training.Training;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProgressController implements ProgressApi {

    private final ReviewTraining training;
    private final CurrentUser user;
    private final Clock clock;

    ProgressController(ReviewTraining training, CurrentUser user, Clock clock) {
        this.training = training;
        this.user = user;
        this.clock = clock;
    }

    @Override
    public ResponseEntity<WeekReportDto> getWeek(@Nullable UUID person, @Nullable LocalDate start) {
        Training theirs = training.of(user.id(), person);
        Week week = start != null ? Week.of(start)
                : theirs.log().lastWeek().orElseGet(() -> Week.of(LocalDate.now(clock)));
        return ResponseEntity.ok(WeekDtos.weekReport(theirs.weeks().report(week)));
    }

    @Override
    public ResponseEntity<List<WeekTotalsDto>> listWeeks(@Nullable UUID person, Integer weeks) {
        return ResponseEntity.ok(training.of(user.id(), person).weeks().last(weeks).stream()
                .map(WeekDtos::weekTotals).toList());
    }

    @Override
    public ResponseEntity<MuscleHistoryDto> getMuscleHistory(@Nullable UUID person, Integer weeks) {
        return ResponseEntity.ok(WeekDtos.muscleHistory(training.of(user.id(), person).muscles().history(weeks)));
    }

    @Override
    public ResponseEntity<List<LiftStatusDto>> listLifts(@Nullable UUID person) {
        Training theirs = training.of(user.id(), person);
        return ResponseEntity.ok(theirs.lifts().current().stream().map(lift -> LiftDtos.liftStatus(theirs, lift))
                .toList());
    }
}
