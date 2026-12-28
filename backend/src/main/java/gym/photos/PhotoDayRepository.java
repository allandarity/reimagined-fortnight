package gym.photos;

import java.time.DayOfWeek;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

interface PhotoDayRepository extends Repository<PhotoDayEntity, UUID> {

    @Query("select d.weekday from PhotoDayEntity d where d.userId = :userId")
    Optional<DayOfWeek> findWeekday(UUID userId);

    @Modifying
    @Query("""
            insert into PhotoDayEntity (userId, weekday) values (:userId, :weekday)
            on conflict (userId) do update set weekday = excluded.weekday
            """)
    void save(UUID userId, DayOfWeek weekday);

    void deleteByUserId(UUID userId);
}
