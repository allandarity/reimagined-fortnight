package gym.photos;

import gym.shared.UserId;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class PhotoStore {

    /** A photo to look at closely, and one for in a row with many others. */
    public record Images(byte[] full, byte[] small) {
    }

    private static final String THIS_ONE = " WHERE user_id = :user AND taken_on = :date AND pose = :pose";

    private final JdbcClient jdbc;

    PhotoStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Oldest first. */
    public List<ProgressPhoto> all(UserId user) {
        return jdbc.sql("SELECT taken_on, pose FROM progress_photo WHERE user_id = :user ORDER BY taken_on, pose")
                .param("user", user.value())
                .query((row, n) -> new ProgressPhoto(row.getObject("taken_on", LocalDate.class),
                        Pose.valueOf(row.getString("pose")))).list();
    }

    public void save(UserId user, ProgressPhoto photo, Images images) {
        about(user, photo, """
                INSERT INTO progress_photo (user_id, taken_on, pose, full_image, small_image)
                VALUES (:user, :date, :pose, :full, :small)
                ON CONFLICT (user_id, taken_on, pose)
                    DO UPDATE SET full_image = excluded.full_image, small_image = excluded.small_image
                """).param("full", images.full()).param("small", images.small()).update();
    }

    public Optional<byte[]> full(UserId user, ProgressPhoto photo) {
        return about(user, photo, "SELECT full_image FROM progress_photo" + THIS_ONE).query(byte[].class).optional();
    }

    public Optional<byte[]> small(UserId user, ProgressPhoto photo) {
        return about(user, photo, "SELECT small_image FROM progress_photo" + THIS_ONE).query(byte[].class).optional();
    }

    /** @return false when there was none */
    public boolean delete(UserId user, ProgressPhoto photo) {
        return about(user, photo, "DELETE FROM progress_photo" + THIS_ONE).update() > 0;
    }

    /** The day of the week someone picked for new photos. */
    public Optional<DayOfWeek> day(UserId user) {
        return jdbc.sql("SELECT weekday FROM photo_day WHERE user_id = :user").param("user", user.value())
                .query((row, n) -> DayOfWeek.valueOf(row.getString("weekday"))).optional();
    }

    /** @param day null when any day will do */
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
