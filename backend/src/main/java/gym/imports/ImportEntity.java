package gym.imports;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** What was uploaded and when. The files themselves are not kept. */
@Entity
@Table(name = "workout_import")
class ImportEntity {

    @Id
    private UUID id;
    private UUID userId;
    private String fileName;
    private Instant importedAt;
    private int rowsRead;
    private int workoutsAdded;
    private int workoutsUpdated;
    private int workoutsUnchanged;
    private int rowsRejected;

    protected ImportEntity() {
    }

    ImportEntity(UUID userId, ImportRecord record) {
        this.id = record.id();
        this.userId = userId;
        this.fileName = record.fileName();
        this.importedAt = record.importedAt();
        this.rowsRead = record.rowsRead();
        this.workoutsAdded = record.workoutsAdded();
        this.workoutsUpdated = record.workoutsUpdated();
        this.workoutsUnchanged = record.workoutsUnchanged();
        this.rowsRejected = record.rowsRejected();
    }
}
