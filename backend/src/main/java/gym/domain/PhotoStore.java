package gym.domain;

import java.util.List;
import java.util.Optional;

public interface PhotoStore {

    /** A photo to look at closely, and one for in a row with many others. */
    record Images(byte[] full, byte[] small) {
    }

    /** Oldest first. */
    List<ProgressPhoto> all(UserId user);

    void save(UserId user, ProgressPhoto photo, Images images);

    Optional<byte[]> full(UserId user, ProgressPhoto photo);

    Optional<byte[]> small(UserId user, ProgressPhoto photo);

    /** @return false when there was none */
    boolean delete(UserId user, ProgressPhoto photo);
}
