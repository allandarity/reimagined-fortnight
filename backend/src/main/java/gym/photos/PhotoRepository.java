package gym.photos;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** Never loads a whole photo: a list needs no images, and whoever looks at one needs one size. */
interface PhotoRepository extends Repository<PhotoEntity, PhotoEntity.Key> {

    List<ProgressPhoto> findByUserIdOrderByTakenOnAscPoseAsc(UUID userId);

    /** @return null when there is none. Spring Data copies an image into an Optional byte by byte, which is slow. */
    @Query("select p.fullImage from PhotoEntity p where p.userId = :userId and p.takenOn = :takenOn and p.pose = :pose")
    byte @Nullable [] findFullImage(UUID userId, LocalDate takenOn, Pose pose);

    /** @return null when there is none */
    @Query("select p.smallImage from PhotoEntity p where p.userId = :userId and p.takenOn = :takenOn and p.pose = :pose")
    byte @Nullable [] findSmallImage(UUID userId, LocalDate takenOn, Pose pose);

    /** Replaces the photo of that day and pose when there is one. */
    @Modifying
    @Query("""
            insert into PhotoEntity (userId, takenOn, pose, fullImage, smallImage)
            values (:userId, :takenOn, :pose, :fullImage, :smallImage)
            on conflict (userId, takenOn, pose)
                do update set fullImage = excluded.fullImage, smallImage = excluded.smallImage
            """)
    void save(UUID userId, LocalDate takenOn, Pose pose, byte[] fullImage, byte[] smallImage);

    /** @return 0 when there was none */
    @Modifying
    @Query("delete from PhotoEntity p where p.userId = :userId and p.takenOn = :takenOn and p.pose = :pose")
    int delete(UUID userId, LocalDate takenOn, Pose pose);
}
