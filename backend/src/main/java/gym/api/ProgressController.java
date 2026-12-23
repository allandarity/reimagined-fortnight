package gym.api;

import gym.api.generated.ProgressApi;
import gym.api.generated.model.LiftStatusDto;
import gym.api.generated.model.MuscleHistoryDto;
import gym.api.generated.model.WeekReportDto;
import gym.api.generated.model.WeekTotalsDto;
import gym.application.ReviewTraining;
import gym.domain.TrainingLog;
import gym.domain.Week;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProgressController implements ProgressApi {

    private final ReviewTraining training;
    private final CurrentUser user;

    ProgressController(ReviewTraining training, CurrentUser user) {
        this.training = training;
        this.user = user;
    }

    @Override
    public ResponseEntity<WeekReportDto> getWeek(UUID person, LocalDate start) {
        TrainingLog log = log(person);
        Week week = start != null ? Week.of(start) : log.lastWeek().orElseGet(() -> Week.of(LocalDate.now()));
        return ResponseEntity.ok(Dtos.weekReport(log.week(week)));
    }

    @Override
    public ResponseEntity<List<WeekTotalsDto>> listWeeks(UUID person, Integer weeks) {
        return ResponseEntity.ok(log(person).recentWeeks(weeks).stream().map(Dtos::weekTotals).toList());
    }

    @Override
    public ResponseEntity<MuscleHistoryDto> getMuscleHistory(UUID person, Integer weeks) {
        return ResponseEntity.ok(Dtos.muscleHistory(log(person).muscleHistory(weeks)));
    }

    @Override
    public ResponseEntity<List<LiftStatusDto>> listLifts(UUID person) {
        TrainingLog log = log(person);
        return ResponseEntity.ok(log.currentLifts().stream().map(lift -> Dtos.liftStatus(log, lift)).toList());
    }

    private TrainingLog log(UUID person) {
        return training.logOf(user.id(), person);
    }
}
