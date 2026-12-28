package gym.api;

import gym.api.generated.WorkoutsApi;
import gym.api.generated.model.WorkoutReviewDto;
import gym.api.generated.model.WorkoutSummaryDto;
import gym.training.ReviewTraining;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class WorkoutsController implements WorkoutsApi {

    private final ReviewTraining training;
    private final CurrentUser user;

    WorkoutsController(ReviewTraining training, CurrentUser user) {
        this.training = training;
        this.user = user;
    }

    @Override
    public ResponseEntity<List<WorkoutSummaryDto>> listWorkouts(@Nullable UUID person) {
        return ResponseEntity.ok(training.of(user.id(), person).workouts().all().stream()
                .map(WorkoutDtos::workoutSummary).toList());
    }

    @Override
    public ResponseEntity<WorkoutReviewDto> getWorkout(UUID id, @Nullable UUID person) {
        return ResponseEntity.ok(training.of(user.id(), person).workouts().review(id)
                .map(WorkoutDtos::workoutReview).orElseThrow(ReviewTraining::noSuchWorkout));
    }

    @Override
    public ResponseEntity<Void> deleteWorkout(UUID id) {
        training.deleteWorkout(user.id(), id);
        return ResponseEntity.noContent().build();
    }
}
