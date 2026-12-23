package gym.api;

import gym.api.generated.PhotosApi;
import gym.api.generated.model.PhotoDayDto;
import gym.api.generated.model.PhotoDiaryDto;
import gym.api.generated.model.PhotoSizeDto;
import gym.api.generated.model.PoseDto;
import gym.application.KeepPhotos;
import gym.domain.PhotoStore.Images;
import gym.domain.Pose;
import gym.domain.ProgressPhoto;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
class PhotosController implements PhotosApi {

    private final KeepPhotos photos;
    private final CurrentUser user;

    PhotosController(KeepPhotos photos, CurrentUser user) {
        this.photos = photos;
        this.user = user;
    }

    @Override
    public ResponseEntity<PhotoDiaryDto> getPhotos() {
        return ResponseEntity.ok(Dtos.photoDiary(photos.diaryOf(user.id())));
    }

    @Override
    public ResponseEntity<Resource> getPhoto(LocalDate date, PoseDto pose, PhotoSizeDto size) {
        ProgressPhoto photo = photo(date, pose);
        byte[] image = size == PhotoSizeDto.SMALL ? photos.small(user.id(), photo) : photos.full(user.id(), photo);
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(new ByteArrayResource(image));
    }

    @Override
    public ResponseEntity<Void> savePhoto(LocalDate date, PoseDto pose, MultipartFile full, MultipartFile small) {
        try {
            photos.save(user.id(), photo(date, pose), new Images(full.getBytes(), small.getBytes()));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deletePhoto(LocalDate date, PoseDto pose) {
        photos.delete(user.id(), photo(date, pose));
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> setPhotoDay(PhotoDayDto photoDay) {
        photos.setDay(user.id(), photoDay.getDay() == null ? null : DayOfWeek.valueOf(photoDay.getDay().getValue()));
        return ResponseEntity.noContent().build();
    }

    private static ProgressPhoto photo(LocalDate date, PoseDto pose) {
        return new ProgressPhoto(date, Pose.valueOf(pose.getValue()));
    }
}
