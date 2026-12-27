package gym.bodyweight;

import gym.shared.UserId;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class BodyWeightStore {

    private final JdbcClient jdbc;

    BodyWeightStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Oldest first. */
    public List<BodyWeight> all(UserId user) {
        return jdbc.sql("SELECT measured_on, weight_kg FROM body_weight WHERE user_id = :user ORDER BY measured_on")
                .param("user", user.value())
                .query((row, n) -> new BodyWeight(row.getObject("measured_on", LocalDate.class),
                        row.getDouble("weight_kg"))).list();
    }

    public void save(UserId user, BodyWeight entry) {
        jdbc.sql("""
                INSERT INTO body_weight (user_id, measured_on, weight_kg) VALUES (:user, :date, :weight)
                ON CONFLICT (user_id, measured_on) DO UPDATE SET weight_kg = excluded.weight_kg
                """).param("user", user.value()).param("date", entry.date()).param("weight", entry.weightKg())
                .update();
    }

    /** @return false when there was none on that day */
    public boolean delete(UserId user, LocalDate date) {
        return jdbc.sql("DELETE FROM body_weight WHERE user_id = :user AND measured_on = :date")
                .param("user", user.value()).param("date", date).update() > 0;
    }
}
