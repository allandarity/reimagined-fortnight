package gym.application;

import gym.domain.BodyWeightStore;
import gym.domain.InvalidRequestException;
import gym.domain.NotFoundException;
import gym.domain.PhotoDiary;
import gym.domain.PhotoStore;
import gym.domain.PhotoStore.Images;
import gym.domain.ProgressPhoto;
import gym.domain.UserId;
import java.time.DayOfWeek;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Photos are for the person in them only. That is why nothing here takes the friend whose training someone may see, unlike
 * everything else in this package.
 */
@Service
public class KeepPhotos {

    private final PhotoStore photos;
    private final BodyWeightStore weights;

    KeepPhotos(PhotoStore photos, BodyWeightStore weights) {
        this.photos = photos;
        this.weights = weights;
    }

    @Transactional(readOnly = true)
    public PhotoDiary diaryOf(UserId user) {
        return PhotoDiary.of(photos.all(user), weights.all(user), photos.day(user).orElse(null));
    }

    /** @param day null when any day will do */
    @Transactional
    public void setDay(UserId user, DayOfWeek day) {
        photos.saveDay(user, day);
    }

    @Transactional
    public void save(UserId user, ProgressPhoto photo, Images images) {
        if (!isJpeg(images.full()) || !isJpeg(images.small())) {
            throw new InvalidRequestException("This isn't a photo that can be shown here. Try another one.");
        }
        photos.save(user, photo, images);
    }

    @Transactional(readOnly = true)
    public byte[] full(UserId user, ProgressPhoto photo) {
        return photos.full(user, photo).orElseThrow(KeepPhotos::noSuchPhoto);
    }

    @Transactional(readOnly = true)
    public byte[] small(UserId user, ProgressPhoto photo) {
        return photos.small(user, photo).orElseThrow(KeepPhotos::noSuchPhoto);
    }

    @Transactional
    public void delete(UserId user, ProgressPhoto photo) {
        if (!photos.delete(user, photo)) {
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
