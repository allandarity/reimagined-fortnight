package gym.friends;

import gym.shared.UserId;
import java.time.Instant;

public record Friend(UserId id, String name, Instant since) {
}
