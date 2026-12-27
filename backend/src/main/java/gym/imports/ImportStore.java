package gym.imports;

import gym.shared.UserId;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** What was uploaded and when. The files themselves are not kept. */
@Repository
class ImportStore {

    private final JdbcClient jdbc;

    ImportStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Makes a second upload by the same user wait until this transaction is done. */
    void lock(UserId user) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:user, 0))").param("user", user.value().toString())
                .query((row, n) -> true).single();
    }

    void add(UserId user, ImportRecord record) {
        jdbc.sql("""
                INSERT INTO workout_import (id, user_id, file_name, imported_at, rows_read, workouts_added,
                    workouts_updated, workouts_unchanged, rows_rejected)
                VALUES (:id, :user, :fileName, :importedAt, :rows, :added, :updated, :unchanged, :rejected)
                """).param("id", record.id()).param("user", user.value()).param("fileName", record.fileName())
                .param("importedAt", record.importedAt().atOffset(ZoneOffset.UTC)).param("rows", record.rowsRead())
                .param("added", record.workoutsAdded()).param("updated", record.workoutsUpdated())
                .param("unchanged", record.workoutsUnchanged()).param("rejected", record.rowsRejected()).update();
    }

    /** Newest first. */
    List<ImportRecord> last(UserId user, int limit) {
        return jdbc.sql("""
                SELECT id, file_name, imported_at, rows_read, workouts_added, workouts_updated, workouts_unchanged,
                       rows_rejected
                FROM workout_import WHERE user_id = :user ORDER BY imported_at DESC LIMIT :limit
                """).param("user", user.value()).param("limit", limit)
                .query((row, n) -> new ImportRecord(row.getObject("id", UUID.class), row.getString("file_name"),
                        row.getObject("imported_at", OffsetDateTime.class).toInstant(), row.getInt("rows_read"),
                        row.getInt("workouts_added"), row.getInt("workouts_updated"),
                        row.getInt("workouts_unchanged"), row.getInt("rows_rejected"))).list();
    }
}
