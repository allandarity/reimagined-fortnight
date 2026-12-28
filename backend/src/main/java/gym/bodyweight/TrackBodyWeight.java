package gym.bodyweight;

import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** For the person themselves only, so nothing here takes a friend. Whether to share it is to become a setting. */
@Service
public class TrackBodyWeight {

    private final BodyWeightRepository weights;

    TrackBodyWeight(BodyWeightRepository weights) {
        this.weights = weights;
    }

    @Transactional(readOnly = true)
    public BodyWeightTrend trendOf(UserId user) {
        return BodyWeightTrend.of(weights.findByUserIdOrderByDate(user.value()));
    }

    @Transactional
    public void record(UserId user, BodyWeight entry) {
        weights.save(user.value(), entry.date(), entry.weightKg());
    }

    @Transactional
    public void delete(UserId user, LocalDate date) {
        if (weights.deleteByUserIdAndDate(user.value(), date) == 0) {
            throw new NotFoundException("There is no weigh-in on this day.");
        }
    }
}
