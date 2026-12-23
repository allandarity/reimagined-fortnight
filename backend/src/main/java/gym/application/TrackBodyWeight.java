package gym.application;

import gym.domain.BodyWeight;
import gym.domain.BodyWeightStore;
import gym.domain.BodyWeightTrend;
import gym.domain.NotFoundException;
import gym.domain.UserId;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrackBodyWeight {

    private final BodyWeightStore store;
    private final ShareTraining sharing;

    TrackBodyWeight(BodyWeightStore store, ShareTraining sharing) {
        this.store = store;
        this.sharing = sharing;
    }

    /** @param person a friend, or null for their own */
    @Transactional(readOnly = true)
    public BodyWeightTrend trendOf(UserId viewer, UUID person) {
        return BodyWeightTrend.of(store.all(sharing.visibleTo(viewer, person)));
    }

    @Transactional
    public void record(UserId user, BodyWeight entry) {
        store.save(user, entry);
    }

    @Transactional
    public void delete(UserId user, LocalDate date) {
        if (!store.delete(user, date)) {
            throw new NotFoundException("There is no weigh-in on this day.");
        }
    }
}
