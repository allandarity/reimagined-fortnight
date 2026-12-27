package gym.routines;

import gym.shared.UserId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Plans that were set up by hand. */
@Repository
public class RoutineStore {

    private final JdbcClient jdbc;

    RoutineStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<SavedRoutine> all(UserId user) {
        Map<UUID, SavedRoutine> routines = new LinkedHashMap<>();
        jdbc.sql("""
                SELECT r.id, r.name, x.name AS exercise, e.sets
                FROM routine r
                JOIN routine_exercise e ON e.user_id = r.user_id AND e.routine_id = r.id
                JOIN exercise x ON x.id = e.exercise_id
                WHERE r.user_id = :user
                ORDER BY r.name, r.id, e.position
                """).param("user", user.value()).query(row -> {
            UUID id = row.getObject("id", UUID.class);
            if (!routines.containsKey(id)) {
                routines.put(id, new SavedRoutine(id, row.getString("name"), new ArrayList<>()));
            }
            routines.get(id).plan().add(new Routine.Planned(row.getString("exercise"), row.getInt("sets")));
        });
        return List.copyOf(routines.values());
    }

    /** Adds the plan, or replaces the one that is there. Its exercises have to exist. */
    public void save(UserId user, SavedRoutine routine) {
        jdbc.sql("""
                INSERT INTO routine (user_id, id, name) VALUES (:user, :id, :name)
                ON CONFLICT (user_id, id) DO UPDATE SET name = excluded.name
                """).param("user", user.value()).param("id", routine.id()).param("name", routine.name()).update();
        jdbc.sql("DELETE FROM routine_exercise WHERE user_id = :user AND routine_id = :id")
                .param("user", user.value()).param("id", routine.id()).update();
        for (int position = 0; position < routine.plan().size(); position++) {
            Routine.Planned planned = routine.plan().get(position);
            jdbc.sql("""
                    INSERT INTO routine_exercise (user_id, routine_id, position, exercise_id, sets)
                    SELECT :user, :id, :position, x.id, :sets FROM exercise x
                    WHERE x.user_id = :user AND x.name = :exercise
                    """).param("user", user.value()).param("id", routine.id()).param("position", position)
                    .param("sets", planned.sets()).param("exercise", planned.exercise()).update();
        }
    }

    /** @return false when there is no such plan */
    public boolean delete(UserId user, UUID id) {
        return jdbc.sql("DELETE FROM routine WHERE user_id = :user AND id = :id").param("user", user.value())
                .param("id", id).update() > 0;
    }
}
