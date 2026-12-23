package gym.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface FriendStore {

    /** Remembers the name that friends see. */
    void saveName(UserId user, String name);

    List<Friend> friends(UserId user);

    boolean areFriends(UserId user, UserId other);

    /** In both directions. Does nothing when they already are. */
    void addFriendship(UserId user, UserId other, Instant since);

    /** In both directions. @return false when they weren't friends */
    boolean removeFriendship(UserId user, UserId other);

    void addInvite(Invite invite);

    /** Invites that haven't expired, newest first. */
    List<Invite> invites(UserId from, Instant now);

    Optional<Invite> invite(String token, Instant now);

    /** Takes the invite, so that of two people accepting it at once only one succeeds. */
    Optional<Invite> useInvite(String token, Instant now);

    /** @return false when there is no such invite from this user */
    boolean deleteInvite(UserId from, String token);
}
