package gym.friends;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One side of it. There are always two. */
@Entity
@Table(name = "friendship")
@IdClass(FriendshipEntity.Key.class)
class FriendshipEntity {

    record Key(UUID userId, UUID friend) {
    }

    @Id
    private UUID userId;
    @Id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "friend_id")
    private PersonEntity friend;
    private Instant since;

    protected FriendshipEntity() {
    }

    FriendshipEntity(UUID userId, PersonEntity friend, Instant since) {
        this.userId = userId;
        this.friend = friend;
        this.since = since;
    }
}
