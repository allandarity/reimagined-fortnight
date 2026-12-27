package gym.exercises;

import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Everyone has their own exercises, because the names are free and the settings are personal. */
@Repository
public class ExerciseStore {

    private static final int BATCH_SIZE = 1000;

    private final JdbcClient jdbc;
    private final JdbcTemplate template;

    ExerciseStore(JdbcClient jdbc, JdbcTemplate template) {
        this.jdbc = jdbc;
        this.template = template;
    }

    /** By name, which is all an export has. */
    public Map<String, Exercise> all(UserId user) {
        return jdbc.sql("""
                SELECT id, name, primary_muscle, secondary_muscles, rep_range_min, rep_range_max
                FROM exercise WHERE user_id = :user
                """).param("user", user.value()).query(ExerciseStore::toExercise).stream()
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
    public void add(UserId user, Collection<Exercise> exercises) {
        template.batchUpdate("INSERT INTO exercise (id, user_id, name) VALUES (?, ?, ?)", exercises, BATCH_SIZE,
                (statement, exercise) -> {
                    statement.setObject(1, exercise.id());
                    statement.setObject(2, user.value());
                    statement.setString(3, exercise.name());
                });
    }

    /** @return false when there is no such exercise */
    public boolean update(UserId user, UUID exerciseId, Muscles muscles, RepRange repRange) {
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

    public static NotFoundException noSuchExercise() {
        return new NotFoundException("This exercise doesn't exist.");
    }
}
