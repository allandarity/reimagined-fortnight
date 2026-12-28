package gym.bodyweight;

import gym.friends.ShareTraining;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrackBodyWeight {

    private final BodyWeightRepository weights;
    private final ShareTraining sharing;

    TrackBodyWeight(BodyWeightRepository weights, ShareTraining sharing) {
        this.weights = weights;
        this.sharing = sharing;
    }

    /** @param person a friend, or null for their own */
    @Transactional(readOnly = true)
    public BodyWeightTrend trendOf(UserId viewer, @Nullable UUID person) {
        return BodyWeightTrend.of(weights.findByUserIdOrderByDate(sharing.visibleTo(viewer, person).value()));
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
