package gym.api;

import gym.api.generated.ExercisesApi;
import gym.api.generated.model.ExerciseDetailDto;
import gym.api.generated.model.ExerciseDto;
import gym.api.generated.model.ExerciseSettingsDto;
import gym.api.generated.model.MuscleGroupDto;
import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.exercises.Muscles;
import gym.exercises.RepRange;
import gym.training.ReviewTraining;
import gym.training.Training;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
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
    public ResponseEntity<List<ExerciseDto>> listExercises(@Nullable UUID person) {
        return ResponseEntity.ok(training.of(user.id(), person).lifts().mostDoneFirst().stream()
                .map(LiftDtos::exercise).toList());
    }

    @Override
    public ResponseEntity<ExerciseDetailDto> getExercise(UUID id, @Nullable UUID person) {
        Training theirs = training.of(user.id(), person);
        return ResponseEntity.ok(theirs.lifts().find(id).map(lift -> LiftDtos.exerciseDetail(theirs, lift))
                .orElseThrow(Exercise::notFound));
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
