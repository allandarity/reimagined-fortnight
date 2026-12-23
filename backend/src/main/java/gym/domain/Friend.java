package gym.domain;

import java.time.Instant;

public record Friend(UserId id, String name, Instant since) {
}
