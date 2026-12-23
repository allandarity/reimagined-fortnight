package gym.api;

import gym.api.generated.BodyWeightApi;
import gym.api.generated.model.BodyWeightInputDto;
import gym.api.generated.model.BodyWeightSeriesDto;
import gym.application.TrackBodyWeight;
import gym.domain.BodyWeight;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class BodyWeightController implements BodyWeightApi {

    private final TrackBodyWeight bodyWeight;
    private final CurrentUser user;

    BodyWeightController(TrackBodyWeight bodyWeight, CurrentUser user) {
        this.bodyWeight = bodyWeight;
        this.user = user;
    }

    @Override
    public ResponseEntity<BodyWeightSeriesDto> getBodyWeights(UUID person) {
        return ResponseEntity.ok(Dtos.bodyWeights(bodyWeight.trendOf(user.id(), person)));
    }

    @Override
    public ResponseEntity<Void> recordBodyWeight(LocalDate date, BodyWeightInputDto input) {
        bodyWeight.record(user.id(), new BodyWeight(date, input.getWeightKg()));
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteBodyWeight(LocalDate date) {
        bodyWeight.delete(user.id(), date);
        return ResponseEntity.noContent().build();
    }
}
