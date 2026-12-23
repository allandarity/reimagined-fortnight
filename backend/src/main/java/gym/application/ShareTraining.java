package gym.application;

import gym.domain.Friend;
import gym.domain.FriendStore;
import gym.domain.InvalidRequestException;
import gym.domain.Invite;
import gym.domain.NotFoundException;
import gym.domain.UserId;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Friends see everything of each other: workouts, notes and body weight. So it takes both of them to become friends. */
@Service
public class ShareTraining {

    private static final Duration INVITE_LASTS = Duration.ofDays(7);
    private static final int TOKEN_BYTES = 24;

    private final FriendStore store;
    private final Clock clock = Clock.systemUTC();
    private final SecureRandom random = new SecureRandom();

    ShareTraining(FriendStore store) {
        this.store = store;
    }

    /**
     * The one place that decides whose training someone may see.
     *
     * @param person null for their own
     */
    @Transactional(readOnly = true)
    public UserId visibleTo(UserId viewer, UUID person) {
        if (person == null || person.equals(viewer.value())) {
            return viewer;
        }
        UserId other = new UserId(person);
        if (!store.areFriends(viewer, other)) {
            throw new NotFoundException("You can't see the training of this person, or not any more.");
        }
        return other;
    }

    @Transactional(readOnly = true)
    public List<Friend> friendsOf(UserId user) {
        return store.friends(user);
    }

    @Transactional
    public void stopSharing(UserId user, UUID friend) {
        if (!store.removeFriendship(user, new UserId(friend))) {
            throw new NotFoundException("You weren't sharing with this person.");
        }
    }

    @Transactional(readOnly = true)
    public List<Invite> openInvites(UserId user) {
        return store.invites(user, clock.instant());
    }

    /** @param name what the other person gets to see */
    @Transactional
    public Invite invite(UserId user, String name) {
        store.saveName(user, name);
        byte[] token = new byte[TOKEN_BYTES];
        random.nextBytes(token);
        Invite invite = new Invite(Base64.getUrlEncoder().withoutPadding().encodeToString(token), user, name,
                clock.instant().plus(INVITE_LASTS));
        store.addInvite(invite);
        return invite;
    }

    @Transactional(readOnly = true)
    public Invite received(String token) {
        return store.invite(token, clock.instant()).orElseThrow(ShareTraining::noSuchInvite);
    }

    @Transactional
    public Friend accept(UserId user, String name, String token) {
        Instant now = clock.instant();
        Invite invite = store.useInvite(token, now).orElseThrow(ShareTraining::noSuchInvite);
        if (invite.from().equals(user)) {
            // Rolls back, so the invite still works for the person it was meant for
            throw new InvalidRequestException("This is your own invite. Send the link to someone else.");
        }
        store.saveName(user, name);
        store.addFriendship(user, invite.from(), now);
        return store.friends(user).stream().filter(friend -> friend.id().equals(invite.from())).findFirst()
                .orElseThrow();
    }

    @Transactional
    public void withdraw(UserId user, String token) {
        if (!store.deleteInvite(user, token)) {
            throw noSuchInvite();
        }
    }

    private static NotFoundException noSuchInvite() {
        return new NotFoundException("This invite doesn't work any more. Ask for a new one.");
    }
}
