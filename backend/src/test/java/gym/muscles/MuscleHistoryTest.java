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
    void history_eightWeeks_comparesTheLastFourWithTheTimeBefore() {
        MuscleHistory history = training(IntStream.range(0, 8).mapToObj(week -> workout(MONDAY.plusWeeks(week),
                entry(BENCH, Collections.nCopies(week < 4 ? 4 : 8, set(60, 10)).toArray(LoggedSet[]::new)))).toList())
                .muscles().history(8);
        MuscleHistory.TrainedMuscle chest = row(history, MuscleGroup.CHEST);
        assertThat(chest.recentSets()).isEqualTo(8);
        // The last four weeks start the day after the fourth workout, 22 days in
        assertThat(chest.earlierSets()).isCloseTo(16 / (22 / 7.0), within(0.001));
        assertThat(chest.exercises()).extracting(each -> each.lift().exercise().name()).containsExactly(BENCH);
        assertThat(history.muscles()).extracting(MuscleHistory.TrainedMuscle::muscle).contains(MuscleGroup.CALVES);
    }

    @Test
    void history_muscleThatGetsNothingNow_remembersWhatTrainedIt() {
        MuscleHistory history = training(
                workout(MONDAY.minusWeeks(30), entry("Plank", set(10, 10))),
                workout(MONDAY.minusWeeks(20), entry("Crunch (Machine)", set(40, 12))),
                workout(MONDAY, entry(BENCH, set(60, 10)))).muscles().history(13);
        assertThat(row(history, MuscleGroup.ABS).recentSets()).isZero();
        assertThat(row(history, MuscleGroup.ABS).lastLift().exercise().name()).isEqualTo("Crunch (Machine)");
        assertThat(row(history, MuscleGroup.TRICEPS).lastLift()).as("only ever assisted").isNull();
    }

    private static MuscleHistory.TrainedMuscle row(MuscleHistory history, MuscleGroup muscle) {
        return history.muscles().stream().filter(row -> row.muscle() == muscle).findFirst().orElseThrow();
    }
}
