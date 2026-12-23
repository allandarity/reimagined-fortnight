package gym.infrastructure.persistence;

import gym.domain.Exercise;
import gym.domain.ImportRecord;
import gym.domain.LoggedSet;
import gym.domain.MuscleGroup;
import gym.domain.MuscleGuess;
import gym.domain.Muscles;
import gym.domain.RepRange;
import gym.domain.SetType;
import gym.domain.StoredWorkout;
import gym.domain.UserId;
import gym.domain.Workout;
import gym.domain.WorkoutStore;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Plain SQL rather than an ORM: a log is always read whole, and workouts are only ever written whole. */
@Repository
class JdbcWorkoutStore implements WorkoutStore {

    private static final int BATCH_SIZE = 1000;

    private final JdbcClient jdbc;
    private final JdbcTemplate template;

    JdbcWorkoutStore(JdbcClient jdbc, JdbcTemplate template) {
        this.jdbc = jdbc;
        this.template = template;
    }

    @Override
    public void lock(UserId user) {
        jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:user, 0))").param("user", user.value().toString())
                .query((row, n) -> true).single();
    }

    @Override
    public List<StoredWorkout> workouts(UserId user) {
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

    @Override
    public Map<String, Exercise> exercises(UserId user) {
        return jdbc.sql("""
                SELECT id, name, primary_muscle, secondary_muscles, rep_range_min, rep_range_max
                FROM exercise WHERE user_id = :user
                """).param("user", user.value()).query(JdbcWorkoutStore::toExercise).stream()
                .collect(Collectors.toMap(Exercise::name, Function.identity()));
    }

    private static Exercise toExercise(ResultSet row, int n) throws SQLException {
        String name = row.getString("name");
        String primary = row.getString("primary_muscle");
        Integer min = row.getObject("rep_range_min", Integer.class);
        return new Exercise(row.getObject("id", UUID.class), name,
                primary == null ? MuscleGuess.forExercise(name)
                        : new Muscles(MuscleGroup.valueOf(primary), toMuscles(row)),
                primary != null, min == null ? null : new RepRange(min, row.getInt("rep_range_max")));
    }

    private static List<MuscleGroup> toMuscles(ResultSet row) throws SQLException {
        return Stream.of((String[]) row.getArray("secondary_muscles").getArray()).map(MuscleGroup::valueOf).toList();
    }

    /** Guessed muscle groups are not stored, so that better guesses apply to exercises that are already here. */
    @Override
    public void addExercises(UserId user, Collection<Exercise> exercises) {
        template.batchUpdate("INSERT INTO exercise (id, user_id, name) VALUES (?, ?, ?)", exercises, BATCH_SIZE,
                (statement, exercise) -> {
                    statement.setObject(1, exercise.id());
                    statement.setObject(2, user.value());
                    statement.setString(3, exercise.name());
                });
    }

    @Override
    public boolean updateExercise(UserId user, UUID exerciseId, Muscles muscles, RepRange repRange) {
        return jdbc.sql("""
                UPDATE exercise SET primary_muscle = :primary, secondary_muscles = :secondary,
                    rep_range_min = :min, rep_range_max = :max
                WHERE id = :id AND user_id = :user
                """).param("primary", muscles.primary().name())
                .param("secondary", muscles.secondary().stream().map(Enum::name).toArray(String[]::new))
                .param("min", repRange == null ? null : repRange.min())
                .param("max", repRange == null ? null : repRange.max())
                .param("id", exerciseId).param("user", user.value()).update() > 0;
    }

    private record EntryRow(UUID workoutId, int position, UUID exerciseId, Workout.Entry entry) {
    }

    private record SetRow(UUID workoutId, int entry, int position, LoggedSet set) {
    }

    @Override
    public void save(UserId user, Collection<StoredWorkout> workouts) {
        if (workouts.isEmpty()) {
            return;
        }
        Map<String, Exercise> exercises = exercises(user);
        List<EntryRow> entries = new ArrayList<>();
        List<SetRow> sets = new ArrayList<>();
        for (StoredWorkout stored : workouts) {
            for (Workout.Entry entry : stored.workout().entries()) {
                int position = entries.isEmpty() || !entries.getLast().workoutId.equals(stored.id()) ? 0
                        : entries.getLast().position + 1;
                entries.add(new EntryRow(stored.id(), position, exercises.get(entry.exerciseName()).id(), entry));
                for (int i = 0; i < entry.sets().size(); i++) {
                    sets.add(new SetRow(stored.id(), position, i, entry.sets().get(i)));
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
            statement.setObject(3, row.exerciseId);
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

    @Override
    public boolean delete(UserId user, UUID workoutId) {
        return jdbc.sql("DELETE FROM workout WHERE id = :id AND user_id = :user").param("id", workoutId)
                .param("user", user.value()).update() > 0;
    }

    @Override
    public void addImport(UserId user, ImportRecord record) {
        jdbc.sql("""
                INSERT INTO workout_import (id, user_id, file_name, imported_at, rows_read, workouts_added,
                    workouts_updated, workouts_unchanged, rows_rejected)
                VALUES (:id, :user, :fileName, :importedAt, :rows, :added, :updated, :unchanged, :rejected)
                """).param("id", record.id()).param("user", user.value()).param("fileName", record.fileName())
                .param("importedAt", record.importedAt().atOffset(ZoneOffset.UTC)).param("rows", record.rowsRead())
                .param("added", record.workoutsAdded()).param("updated", record.workoutsUpdated())
                .param("unchanged", record.workoutsUnchanged()).param("rejected", record.rowsRejected()).update();
    }

    @Override
    public List<ImportRecord> imports(UserId user, int limit) {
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
