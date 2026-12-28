package gym.friends;

import gym.shared.UserId;
import java.time.Instant;

/** Whoever has the token can become a friend, once. */
public record Invite(String token, UserId from, String fromName, Instant expiresAt) {
}
