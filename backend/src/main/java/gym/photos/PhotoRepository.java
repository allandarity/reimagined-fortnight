package gym.photos;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** Never loads a whole photo: a list needs no images, and whoever looks at one needs one size. */
interface PhotoRepository extends Repository<PhotoEntity, PhotoEntity.Key> {

    List<ProgressPhoto> findByUserIdOrderByTakenOnAscPoseAsc(UUID userId);

    @Query("select p.fullImage from PhotoEntity p where p.userId = :userId and p.takenOn = :takenOn and p.pose = :pose")
    Optional<byte[]> findFullImage(UUID userId, LocalDate takenOn, Pose pose);

    @Query("select p.smallImage from PhotoEntity p where p.userId = :userId and p.takenOn = :takenOn and p.pose = :pose")
    Optional<byte[]> findSmallImage(UUID userId, LocalDate takenOn, Pose pose);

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
