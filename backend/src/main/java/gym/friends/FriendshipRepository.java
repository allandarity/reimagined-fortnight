package gym.friends;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface FriendshipRepository extends Repository<FriendshipEntity, FriendshipEntity.Key> {

    @Query("""
            select new gym.friends.Friend(new gym.shared.UserId(p.userId), p.name, f.since)
            from FriendshipEntity f join f.friend p where f.userId = :userId order by lower(p.name), p.userId
            """)
    List<Friend> findFriends(UUID userId);

    boolean existsByUserIdAndFriendUserId(UUID userId, UUID friendId);

    void save(FriendshipEntity friendship);

    /** In both directions. @return 0 when they weren't friends */
    @Modifying
    @Query("""
            delete from FriendshipEntity f
            where f.userId = :one and f.friend.userId = :other or f.userId = :other and f.friend.userId = :one
            """)
    int deleteBetween(UUID one, UUID other);
}
