package gym.friends;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "friend_invite")
class InviteEntity {

    @Id
    private String token;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private PersonEntity sender;
    private Instant expiresAt;

    protected InviteEntity() {
    }

    InviteEntity(String token, PersonEntity sender, Instant expiresAt) {
        this.token = token;
        this.sender = sender;
        this.expiresAt = expiresAt;
    }
}
