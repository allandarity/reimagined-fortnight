package gym.workouts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;

import gym.log.StoredWorkout;
import gym.training.Training;
import org.junit.jupiter.api.Test;

class WorkoutReviewsTest {

    @Test
    void onlyTheLatestSessionOfAnExerciseGetsATarget() {
        StoredWorkout first = workout(MONDAY, entry("Squat (Barbell)", set(100, 5)));
        StoredWorkout second = workout(MONDAY.plusDays(2), entry("Squat (Barbell)", set(100, 6)));
        WorkoutReviews reviews = training(first, second).workouts();
        assertThat(reviews.review(first.id()).orElseThrow().exercises().getFirst().nextTarget()).isNull();
        assertThat(reviews.review(second.id()).orElseThrow().exercises().getFirst().nextTarget()).isNotNull();
    }

    @Test
    void anExerciseDoneTwiceInAWorkoutIsOneSession() {
        Training training = training(workout(MONDAY, entry("Squat (Barbell)", set(100, 5)),
                entry("Bench Press (Barbell)", set(80, 5)), entry("Squat (Barbell)", set(80, 10))));
        assertThat(training.lifts().all()).hasSize(2);
        assertThat(training.workouts().all().getFirst().exercises()).isEqualTo(2);
        assertThat(training.workouts().all().getFirst().workingSets()).isEqualTo(3);
    }
}
