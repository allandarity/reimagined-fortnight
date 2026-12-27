package gym.muscles;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.exercises.MuscleGroup;
import gym.log.LoggedSet;
import java.util.Collections;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class MuscleHistoryTest {

    private static final String BENCH = "Bench Press (Barbell)";

    @Test
    void comparesTheLastFourWeeksOfAMuscleWithTheTimeBefore() {
        MuscleHistory history = training(IntStream.range(0, 8).mapToObj(week -> workout(MONDAY.plusWeeks(week),
                entry(BENCH, Collections.nCopies(week < 4 ? 4 : 8, set(60, 10)).toArray(LoggedSet[]::new)))).toList())
                .muscles().history(8);
        MuscleHistory.TrainedMuscle chest = history.muscles().stream()
                .filter(row -> row.muscle() == MuscleGroup.CHEST).findFirst().orElseThrow();
        assertThat(chest.recentSets()).isEqualTo(8);
        // The last four weeks start the day after the fourth workout, 22 days in
        assertThat(chest.earlierSets()).isCloseTo(16 / (22 / 7.0), within(0.001));
        assertThat(chest.exercises()).extracting(each -> each.lift().exercise().name()).containsExactly(BENCH);
        assertThat(history.muscles()).extracting(MuscleHistory.TrainedMuscle::muscle).contains(MuscleGroup.CALVES);
    }
}
