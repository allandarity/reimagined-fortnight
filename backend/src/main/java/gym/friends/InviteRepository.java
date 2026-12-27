package gym.friends;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface InviteRepository extends Repository<InviteEntity, String> {

    @Query("""
            select new gym.friends.Invite(i.token, new gym.shared.UserId(p.userId), p.name, i.expiresAt)
            from InviteEntity i join i.sender p where i.token = :token and i.expiresAt > :now
            """)
    Optional<Invite> findOpen(String token, Instant now);

    /** Newest first. */
    @Query("""
            select new gym.friends.Invite(i.token, new gym.shared.UserId(p.userId), p.name, i.expiresAt)
            from InviteEntity i join i.sender p where p.userId = :sender and i.expiresAt > :now order by i.expiresAt desc
            """)
    List<Invite> findOpenFrom(UUID sender, Instant now);

    void save(InviteEntity invite);

    /** @return 0 when it is gone already */
    @Modifying
    @Query("delete from InviteEntity i where i.token = :token and i.sender.userId = :sender")
    int delete(String token, UUID sender);

    @Modifying
    @Query("delete from InviteEntity i where i.expiresAt < :now")
    void deleteExpired(Instant now);
}
