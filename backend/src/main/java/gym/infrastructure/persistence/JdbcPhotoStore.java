package gym.infrastructure.persistence;

import gym.domain.PhotoStore;
import gym.domain.Pose;
import gym.domain.ProgressPhoto;
import gym.domain.UserId;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcPhotoStore implements PhotoStore {

    private static final String THIS_ONE = " WHERE user_id = :user AND taken_on = :date AND pose = :pose";

    private final JdbcClient jdbc;

    JdbcPhotoStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<ProgressPhoto> all(UserId user) {
        return jdbc.sql("SELECT taken_on, pose FROM progress_photo WHERE user_id = :user ORDER BY taken_on, pose")
                .param("user", user.value())
                .query((row, n) -> new ProgressPhoto(row.getObject("taken_on", LocalDate.class),
                        Pose.valueOf(row.getString("pose")))).list();
    }

    @Override
    public void save(UserId user, ProgressPhoto photo, Images images) {
        about(user, photo, """
                INSERT INTO progress_photo (user_id, taken_on, pose, full_image, small_image)
                VALUES (:user, :date, :pose, :full, :small)
                ON CONFLICT (user_id, taken_on, pose)
                    DO UPDATE SET full_image = excluded.full_image, small_image = excluded.small_image
                """).param("full", images.full()).param("small", images.small()).update();
    }

    @Override
    public Optional<byte[]> full(UserId user, ProgressPhoto photo) {
        return about(user, photo, "SELECT full_image FROM progress_photo" + THIS_ONE).query(byte[].class).optional();
    }

    @Override
    public Optional<byte[]> small(UserId user, ProgressPhoto photo) {
        return about(user, photo, "SELECT small_image FROM progress_photo" + THIS_ONE).query(byte[].class).optional();
    }

    @Override
    public boolean delete(UserId user, ProgressPhoto photo) {
        return about(user, photo, "DELETE FROM progress_photo" + THIS_ONE).update() > 0;
    }

    @Override
    public Optional<DayOfWeek> day(UserId user) {
        return jdbc.sql("SELECT weekday FROM photo_day WHERE user_id = :user").param("user", user.value())
                .query((row, n) -> DayOfWeek.valueOf(row.getString("weekday"))).optional();
    }

    @Override
    public void saveDay(UserId user, DayOfWeek day) {
        if (day == null) {
            jdbc.sql("DELETE FROM photo_day WHERE user_id = :user").param("user", user.value()).update();
            return;
        }
        jdbc.sql("""
                INSERT INTO photo_day (user_id, weekday) VALUES (:user, :day)
                ON CONFLICT (user_id) DO UPDATE SET weekday = excluded.weekday
                """).param("user", user.value()).param("day", day.name()).update();
    }

    private JdbcClient.StatementSpec about(UserId user, ProgressPhoto photo, String sql) {
        return jdbc.sql(sql).param("user", user.value()).param("date", photo.takenOn())
                .param("pose", photo.pose().name());
    }
}
