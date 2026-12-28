package gym.steps;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class StepDiaryTest {

    private static final LocalDate DAY = LocalDate.of(2026, 12, 14);

    /** 8,000 steps on each of the days after one another. */
    private static StepDiary fourDays(StepGoal... goals) {
        return StepDiary.of(IntStream.range(0, 4).mapToObj(i -> new DailySteps(DAY.plusDays(i), 8000)).toList(),
                List.of(goals));
    }

    @Test
    void of_goalChanged_holdsEachDayAgainstTheGoalOfThatDay() {
        var diary = fourDays(new StepGoal(DAY.plusDays(1), 8000), new StepGoal(DAY.plusDays(3), 10000));
        assertThat(diary.days()).extracting(StepDiary.Day::goal).as("the first goal also goes for the day before it")
                .containsExactly(8000, 8000, 8000, 10000);
        assertThat(diary.days()).extracting(StepDiary.Day::reached).containsExactly(true, true, true, false);
        assertThat(diary.goal()).isEqualTo(10000);
    }

    @Test
    void of_noGoal_doesNotSayWhetherItWasReached() {
        assertThat(fourDays().days()).extracting(StepDiary.Day::reached).containsOnlyNulls();
        assertThat(fourDays().goal()).isNull();
    }
}
