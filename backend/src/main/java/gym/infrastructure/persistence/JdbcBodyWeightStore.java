package gym.infrastructure.persistence;

import gym.domain.BodyWeight;
import gym.domain.BodyWeightStore;
import gym.domain.UserId;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcBodyWeightStore implements BodyWeightStore {

    private final JdbcClient jdbc;

    JdbcBodyWeightStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<BodyWeight> all(UserId user) {
        return jdbc.sql("SELECT measured_on, weight_kg FROM body_weight WHERE user_id = :user ORDER BY measured_on")
                .param("user", user.value())
                .query((row, n) -> new BodyWeight(row.getObject("measured_on", LocalDate.class),
                        row.getDouble("weight_kg"))).list();
    }

    @Override
    public void save(UserId user, BodyWeight entry) {
        jdbc.sql("""
                INSERT INTO body_weight (user_id, measured_on, weight_kg) VALUES (:user, :date, :weight)
                ON CONFLICT (user_id, measured_on) DO UPDATE SET weight_kg = excluded.weight_kg
                """).param("user", user.value()).param("date", entry.date()).param("weight", entry.weightKg())
                .update();
    }

    @Override
    public boolean delete(UserId user, LocalDate date) {
        return jdbc.sql("DELETE FROM body_weight WHERE user_id = :user AND measured_on = :date")
                .param("user", user.value()).param("date", date).update() > 0;
    }
}
