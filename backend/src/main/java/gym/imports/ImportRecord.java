package gym.imports;

import java.time.Instant;
import java.util.UUID;

public record ImportRecord(UUID id, String fileName, Instant importedAt, int rowsRead, int workoutsAdded,
                           int workoutsUpdated, int workoutsUnchanged, int rowsRejected) {
}
