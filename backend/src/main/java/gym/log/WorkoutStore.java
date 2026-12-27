package gym.log;

import gym.shared.UserId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Plain SQL rather than an ORM: a log is always read whole, and workouts are only ever written whole.
 *
 * Like in every store, everything asks for the user, so that nobody can reach the data of someone else by guessing an id.
 */
@Repository
public class WorkoutStore {

    private static final int BATCH_SIZE = 1000;

    private final JdbcClient jdbc;
    private final JdbcTemplate template;

    WorkoutStore(JdbcClient jdbc, JdbcTemplate template) {
        this.jdbc = jdbc;
        this.template = template;
    }

    public List<StoredWorkout> all(UserId user) {
        Map<UUID, WorkoutRows> workouts = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT w.id, w.title, w.description, w.started_at, w.ended_at,
                       e.position AS entry, x.name, e.superset_id, e.notes,
                       s.type, s.weight_kg, s.reps, s.distance_km, s.duration_seconds, s.rpe
                FROM workout w
                JOIN workout_entry e ON e.workout_id = w.id
                JOIN exercise x ON x.id = e.exercise_id
                JOIN workout_set s ON s.workout_id = e.workout_id AND s.entry = e.position
                WHERE w.user_id = :user
                ORDER BY w.started_at, w.id, e.position, s.position
                """).param("user", user.value()).query(row -> {
            UUID id = row.getObject("id", UUID.class);
            if (!workouts.containsKey(id)) {
                workouts.put(id, WorkoutRows.from(row));
            }
            workouts.get(id).add(row);
        });
        return workouts.entrySet().stream()
                .map(workout -> new StoredWorkout(workout.getKey(), workout.getValue().toWorkout())).toList();
    }

    private record WorkoutRows(String title, String description, LocalDateTime startedAt, LocalDateTime endedAt,
                               Map<Integer, Workout.Entry> entries) {

        static WorkoutRows from(ResultSet row) throws SQLException {
            return new WorkoutRows(row.getString("title"), row.getString("description"),
                    row.getObject("started_at", LocalDateTime.class),
                    row.getObject("ended_at", LocalDateTime.class), new LinkedHashMap<>());
        }

        void add(ResultSet row) throws SQLException {
            int position = row.getInt("entry");
            if (!entries.containsKey(position)) {
                entries.put(position, new Workout.Entry(row.getString("name"),
                        row.getObject("superset_id", Integer.class), row.getString("notes"), new ArrayList<>()));
            }
            entries.get(position).sets().add(new LoggedSet(SetType.valueOf(row.getString("type")),
                    row.getObject("weight_kg", Double.class), row.getObject("reps", Integer.class),
                    row.getObject("distance_km", Double.class), row.getObject("duration_seconds", Integer.class),
                    row.getObject("rpe", Double.class)));
        }

        Workout toWorkout() {
            return new Workout(title, description, startedAt, endedAt, List.copyOf(entries.values()));
        }
    }

    private record EntryRow(UUID workoutId, int position, Workout.Entry entry) {
    }

    private record SetRow(UUID workoutId, int entry, int position, LoggedSet set) {
    }

    /**
     * Adds workouts, or replaces the ones with an id that is already there.
     *
     * @param exerciseIds by name, for every exercise in these workouts
     */
    public void save(UserId user, Collection<StoredWorkout> workouts, Map<String, UUID> exerciseIds) {
        if (workouts.isEmpty()) {
            return;
        }
        List<EntryRow> entries = new ArrayList<>();
        List<SetRow> sets = new ArrayList<>();
        for (StoredWorkout stored : workouts) {
            for (int entry = 0; entry < stored.workout().entries().size(); entry++) {
                EntryRow row = new EntryRow(stored.id(), entry, stored.workout().entries().get(entry));
                entries.add(row);
                for (int position = 0; position < row.entry.sets().size(); position++) {
                    sets.add(new SetRow(stored.id(), entry, position, row.entry.sets().get(position)));
                }
            }
        }

        jdbc.sql("DELETE FROM workout WHERE user_id = :user AND id = ANY(:ids)").param("user", user.value())
                .param("ids", workouts.stream().map(StoredWorkout::id).toArray(UUID[]::new)).update();
        template.batchUpdate("""
                INSERT INTO workout (id, user_id, title, description, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?)
                """, workouts, BATCH_SIZE, (statement, stored) -> {
            statement.setObject(1, stored.id());
            statement.setObject(2, user.value());
            statement.setString(3, stored.workout().title());
            statement.setString(4, stored.workout().description());
            statement.setObject(5, stored.workout().startedAt());
            statement.setObject(6, stored.workout().endedAt());
        });
        template.batchUpdate("""
                INSERT INTO workout_entry (workout_id, position, exercise_id, superset_id, notes)
                VALUES (?, ?, ?, ?, ?)
                """, entries, BATCH_SIZE, (statement, row) -> {
            statement.setObject(1, row.workoutId);
            statement.setInt(2, row.position);
            statement.setObject(3, exerciseIds.get(row.entry.exerciseName()));
            statement.setObject(4, row.entry.supersetId());
            statement.setString(5, row.entry.notes());
        });
        template.batchUpdate("""
                INSERT INTO workout_set
                    (workout_id, entry, position, type, weight_kg, reps, distance_km, duration_seconds, rpe)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, sets, BATCH_SIZE, (statement, row) -> {
            statement.setObject(1, row.workoutId);
            statement.setInt(2, row.entry);
            statement.setInt(3, row.position);
            statement.setString(4, row.set.type().name());
            statement.setObject(5, row.set.weightKg());
            statement.setObject(6, row.set.reps());
            statement.setObject(7, row.set.distanceKm());
            statement.setObject(8, row.set.durationSeconds());
            statement.setObject(9, row.set.rpe());
        });
    }

    /** @return false when there is no such workout */
    public boolean delete(UserId user, UUID workoutId) {
        return jdbc.sql("DELETE FROM workout WHERE id = :id AND user_id = :user").param("id", workoutId)
                .param("user", user.value()).update() > 0;
    }
}
