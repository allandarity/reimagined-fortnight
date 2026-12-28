package gym.friends;

import gym.shared.InvalidRequestException;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Friends see each other's workouts, notes, steps and goals, so it takes both of them to become friends. Photos and body weight
 * are not shared at all.
 */
@Service
public class ShareTraining {

    private static final Duration INVITE_LASTS = Duration.ofDays(7);
    private static final int TOKEN_BYTES = 24;

    private final PersonRepository people;
    private final FriendshipRepository friendships;
    private final InviteRepository invites;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    ShareTraining(PersonRepository people, FriendshipRepository friendships, InviteRepository invites, Clock clock) {
        this.people = people;
        this.friendships = friendships;
        this.invites = invites;
        this.clock = clock;
    }

    /**
     * The one place that decides whose training someone may see.
     *
     * @param person null for their own
     */
    @Transactional(readOnly = true)
    public UserId visibleTo(UserId viewer, @Nullable UUID person) {
        if (person == null || person.equals(viewer.value())) {
            return viewer;
        }
        if (!friendships.existsByUserIdAndFriendUserId(viewer.value(), person)) {
            throw new NotFoundException("You can't see the training of this person, or not any more.");
        }
        return new UserId(person);
    }

    @Transactional(readOnly = true)
    public List<Friend> friendsOf(UserId user) {
        return friendships.findFriends(user.value());
    }

    @Transactional
    public void stopSharing(UserId user, UUID friend) {
        if (friendships.deleteBetween(user.value(), friend) == 0) {
            throw new NotFoundException("You weren't sharing with this person.");
        }
    }

    @Transactional(readOnly = true)
    public List<Invite> openInvites(UserId user) {
        return invites.findOpenFrom(user.value(), clock.instant());
    }

    /** @param name what the other person gets to see */
    @Transactional
    public Invite invite(UserId user, String name) {
        Instant now = clock.instant();
        byte[] token = new byte[TOKEN_BYTES];
        random.nextBytes(token);
        Invite invite = new Invite(Base64.getUrlEncoder().withoutPadding().encodeToString(token), user, name,
                now.plus(INVITE_LASTS));
        invites.deleteExpired(now);
        people.save(user.value(), name);
        invites.save(new InviteEntity(invite.token(), people.getReferenceById(user.value()), invite.expiresAt()));
        return invite;
    }

    @Transactional(readOnly = true)
    public Invite received(String token) {
        return invites.findOpen(token, clock.instant()).orElseThrow(ShareTraining::noSuchInvite);
    }

    @Transactional
    public Friend accept(UserId user, String name, String token) {
        Invite invite = received(token);
        if (invite.from().equals(user)) {
            throw new InvalidRequestException("This is your own invite. Send the link to someone else.");
        }
        // Of two people who accept it at once, only one gets to delete it
        if (invites.delete(token, invite.from().value()) == 0) {
            throw noSuchInvite();
        }
        people.save(user.value(), name);
        befriend(user.value(), invite.from().value());
        return friendsOf(user).stream().filter(friend -> friend.id().equals(invite.from())).findFirst().orElseThrow();
    }

    private void befriend(UUID one, UUID other) {
        if (!friendships.existsByUserIdAndFriendUserId(one, other)) {
            Instant now = clock.instant();
            friendships.save(new FriendshipEntity(one, people.getReferenceById(other), now));
            friendships.save(new FriendshipEntity(other, people.getReferenceById(one), now));
        }
    }

    @Transactional
    public void withdraw(UserId user, String token) {
        if (invites.delete(token, user.value()) == 0) {
            throw noSuchInvite();
        }
    }

    private static NotFoundException noSuchInvite() {
        return new NotFoundException("This invite doesn't work any more. Ask for a new one.");
    }
}
