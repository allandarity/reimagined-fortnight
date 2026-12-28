package gym.photos;

import gym.bodyweight.BodyWeightRepository;
import gym.shared.InvalidRequestException;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.time.DayOfWeek;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Photos are for the person in them only. That is why nothing here takes the friend whose training someone may see, unlike
 * the rest of the app.
 */
@Service
public class KeepPhotos {

    /** A photo to look at closely, and one for in a row with many others. */
    public record Images(byte[] full, byte[] small) {
    }

    private final PhotoRepository photos;
    private final PhotoDayRepository photoDays;
    private final BodyWeightRepository weights;

    KeepPhotos(PhotoRepository photos, PhotoDayRepository photoDays, BodyWeightRepository weights) {
        this.photos = photos;
        this.photoDays = photoDays;
        this.weights = weights;
    }

    @Transactional(readOnly = true)
    public PhotoDiary diaryOf(UserId user) {
        return PhotoDiary.of(photos.findByUserIdOrderByTakenOnAscPoseAsc(user.value()),
                weights.findByUserIdOrderByDate(user.value()), photoDays.findWeekday(user.value()).orElse(null));
    }

    /** @param day null when any day will do */
    @Transactional
    public void setDay(UserId user, @Nullable DayOfWeek day) {
        if (day == null) {
            photoDays.deleteByUserId(user.value());
        } else {
            photoDays.save(user.value(), day);
        }
    }

    @Transactional
    public void save(UserId user, ProgressPhoto photo, Images images) {
        if (!isJpeg(images.full()) || !isJpeg(images.small())) {
            throw new InvalidRequestException("This isn't a photo that can be shown here. Try another one.");
        }
        photos.save(user.value(), photo.takenOn(), photo.pose(), images.full(), images.small());
    }

    @Transactional(readOnly = true)
    public byte[] full(UserId user, ProgressPhoto photo) {
        return Optional.ofNullable(photos.findFullImage(user.value(), photo.takenOn(), photo.pose()))
                .orElseThrow(KeepPhotos::noSuchPhoto);
    }

    @Transactional(readOnly = true)
    public byte[] small(UserId user, ProgressPhoto photo) {
        return Optional.ofNullable(photos.findSmallImage(user.value(), photo.takenOn(), photo.pose()))
                .orElseThrow(KeepPhotos::noSuchPhoto);
    }

    @Transactional
    public void delete(UserId user, ProgressPhoto photo) {
        if (photos.delete(user.value(), photo.takenOn(), photo.pose()) == 0) {
            throw noSuchPhoto();
        }
    }

    /** They are sent back as image/jpeg, so nothing else may get in. */
    private static boolean isJpeg(byte[] image) {
        return image.length > 3 && (image[0] & 0xff) == 0xff && (image[1] & 0xff) == 0xd8 && (image[2] & 0xff) == 0xff;
    }

    private static NotFoundException noSuchPhoto() {
        return new NotFoundException("There is no such photo on this day.");
    }
}
