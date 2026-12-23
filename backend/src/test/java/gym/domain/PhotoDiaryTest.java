package gym.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PhotoDiaryTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 14);
    private static final ProgressPhoto PHOTO = new ProgressPhoto(MONDAY.plusDays(2), Pose.FRONT);

    @Test
    void showsWhatSomeoneWeighedThatDayAndThatWeek() {
        var diary = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY.minusDays(1), 90),
                new BodyWeight(MONDAY, 82), new BodyWeight(PHOTO.takenOn(), 81), new BodyWeight(MONDAY.plusDays(6), 80),
                new BodyWeight(MONDAY.plusDays(7), 70)));
        assertThat(diary.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, 81.0, 81.0));
    }

    @Test
    void leavesTheWeightOutWithoutAWeighIn() {
        var otherDay = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY, 82)));
        assertThat(otherDay.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, null, 82.0));
        var otherWeek = PhotoDiary.of(List.of(PHOTO), List.of(new BodyWeight(MONDAY.minusDays(1), 82)));
        assertThat(otherWeek.entries()).containsExactly(new PhotoDiary.Entry(PHOTO, null, null));
    }

    @Test
    void newOnesAreDueAWeekAfterTheLast() {
        var earlier = new ProgressPhoto(MONDAY.minusDays(20), Pose.BACK);
        assertThat(PhotoDiary.of(List.of(earlier, PHOTO), List.of()).dueOn()).isEqualTo(PHOTO.takenOn().plusDays(7));
        assertThat(PhotoDiary.of(List.of(), List.of()).dueOn()).isNull();
    }
}
