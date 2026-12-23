package gym.api;

import gym.api.generated.ExercisesApi;
import gym.api.generated.model.ExerciseDetailDto;
import gym.api.generated.model.ExerciseDto;
import gym.api.generated.model.ExerciseSettingsDto;
import gym.api.generated.model.MuscleGroupDto;
import gym.application.ReviewTraining;
import gym.domain.MuscleGroup;
import gym.domain.Muscles;
import gym.domain.RepRange;
import gym.domain.TrainingLog;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ExercisesController implements ExercisesApi {

    private final ReviewTraining training;
    private final CurrentUser user;

    ExercisesController(ReviewTraining training, CurrentUser user) {
        this.training = training;
        this.user = user;
    }

    @Override
    public ResponseEntity<List<ExerciseDto>> listExercises(UUID person) {
        return ResponseEntity.ok(training.logOf(user.id(), person).lifts().stream().map(Dtos::exercise).toList());
    }

    @Override
    public ResponseEntity<ExerciseDetailDto> getExercise(UUID id, UUID person) {
        TrainingLog log = training.logOf(user.id(), person);
        return ResponseEntity.ok(log.lift(id).map(lift -> Dtos.exerciseDetail(log, lift))
                .orElseThrow(ReviewTraining::noSuchExercise));
    }

    @Override
    public ResponseEntity<Void> updateExerciseSettings(UUID id, ExerciseSettingsDto settings) {
        Muscles muscles = new Muscles(muscle(settings.getPrimaryMuscle()),
                settings.getSecondaryMuscles().stream().map(ExercisesController::muscle).toList());
        RepRange range = settings.getRepRange() == null ? null
                : new RepRange(settings.getRepRange().getMin(), settings.getRepRange().getMax());
        training.updateExercise(user.id(), id, muscles, range);
        return ResponseEntity.noContent().build();
    }

    private static MuscleGroup muscle(MuscleGroupDto muscle) {
        return MuscleGroup.valueOf(muscle.getValue());
    }
}
