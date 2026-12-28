package gym.api;

import static gym.api.Dtos.rounded;

import gym.api.generated.BodyWeightApi;
import gym.api.generated.model.BodyWeightEntryDto;
import gym.api.generated.model.BodyWeightInputDto;
import gym.api.generated.model.BodyWeightSeriesDto;
import gym.bodyweight.BodyWeight;
import gym.bodyweight.BodyWeightTrend;
import gym.bodyweight.TrackBodyWeight;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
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
    public ResponseEntity<BodyWeightSeriesDto> getBodyWeights(@Nullable UUID person) {
        return ResponseEntity.ok(series(bodyWeight.trendOf(user.id(), person)));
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

    private static BodyWeightSeriesDto series(BodyWeightTrend trend) {
        return new BodyWeightSeriesDto(trend.points().stream().map(point -> new BodyWeightEntryDto(
                point.entry().date(), rounded(point.entry().weightKg()), rounded(point.trendKg()))).toList())
                .weeklyChangeKg(rounded(trend.weeklyChangeKg()));
    }
}
