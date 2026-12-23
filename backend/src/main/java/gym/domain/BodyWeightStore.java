package gym.domain;

import java.time.LocalDate;
import java.util.List;

public interface BodyWeightStore {

    /** Oldest first. */
    List<BodyWeight> all(UserId user);

    void save(UserId user, BodyWeight entry);

    /** @return false when there was none on that day */
    boolean delete(UserId user, LocalDate date);
}
