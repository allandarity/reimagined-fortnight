package gym.photos;

import static org.assertj.core.api.Assertions.assertThat;

import gym.bodyweight.BodyWeight;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PhotoDiaryTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 14);
    private static final ProgressPhoto PHOTO = new ProgressPhoto(MONDAY.plusDays(2), Pose.FRONT);

    @Test
    void of_weighInsThatWeek_showsTheWeightOfThatDayAndThatWeek() {
        var diary = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY.minusDays(1), 90),
                new BodyWeight(MONDAY, 82), new BodyWeight(PHOTO.takenOn(), 81), new BodyWeight(MONDAY.plusDays(6), 80),
                new BodyWeight(MONDAY.plusDays(7), 70)), null);
        assertThat(diary.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, 81.0, 81.0));
    }

    @Test
    void of_noWeighIn_leavesTheWeightOut() {
        var otherDay = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY, 82)), null);
        assertThat(otherDay.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, null, 82.0));
        var otherWeek = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY.minusDays(1), 82)), null);
        assertThat(otherWeek.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, null, null));
    }

    @Test
    void of_noPhotoDay_newPhotosAreDueAWeekAfterTheLast() {
        var earlier = new ProgressPhoto(MONDAY.minusDays(20), Pose.BACK);
        assertThat(PhotoDiary.of(List.of(earlier, PHOTO), List.of(), null).dueOn())
                .isEqualTo(PHOTO.takenOn().plusDays(7));
        assertThat(PhotoDiary.of(List.of(), List.of(), null).dueOn()).isNull();
        assertThat(PhotoDiary.of(List.of(), List.of(), DayOfWeek.SUNDAY).dueOn()).isNull();
    }

    @Test
    void of_photoDaySet_newPhotosAreDueOnTheOneClosestToAWeekLater() {
        LocalDate sunday = MONDAY.minusDays(1);
        assertThat(dueOnSundayAfter(sunday)).isEqualTo(sunday.plusDays(7));
        assertThat(dueOnSundayAfter(sunday.minusDays(1))).as("a day early").isEqualTo(sunday.plusDays(7));
        assertThat(dueOnSundayAfter(sunday.plusDays(3))).as("three days late").isEqualTo(sunday.plusDays(7));
        assertThat(dueOnSundayAfter(sunday.plusDays(4))).as("closer to the next one").isEqualTo(sunday.plusDays(14));
    }

    private static LocalDate dueOnSundayAfter(LocalDate last) {
        return PhotoDiary.of(List.of(new ProgressPhoto(last, Pose.FRONT)), List.of(), DayOfWeek.SUNDAY).dueOn();
    }
}
