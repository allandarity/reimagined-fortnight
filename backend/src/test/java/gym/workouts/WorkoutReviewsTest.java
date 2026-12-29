package gym.workouts;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;

import gym.lifts.TargetResult.Outcome;
import gym.log.StoredWorkout;
import gym.training.Training;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class WorkoutReviewsTest {

    @Test
    void review_exerciseInTwoWorkouts_onlyTheLatestGetsATarget() {
        StoredWorkout first = workout(MONDAY, entry("Squat (Barbell)", set(100, 5)));
        StoredWorkout second = workout(MONDAY.plusDays(2), entry("Squat (Barbell)", set(100, 6)));
        WorkoutReviews reviews = training(first, second).workouts();
        assertThat(reviews.review(first.id()).orElseThrow().exercises().getFirst().nextTarget()).isNull();
        assertThat(reviews.review(second.id()).orElseThrow().exercises().getFirst().nextTarget()).isNotNull();
    }

    @Test
    void review_eachWorkout_holdsItAgainstTheTargetFromBeforeIt() {
        StoredWorkout first = workout(MONDAY, entry("Squat (Barbell)", set(100, 9)));
        StoredWorkout second = workout(MONDAY.plusDays(2), entry("Squat (Barbell)", set(100, 10)));
        StoredWorkout third = workout(MONDAY.plusDays(4), entry("Squat (Barbell)", set(100, 10)));
        WorkoutReviews reviews = training(first, second, third).workouts();
        assertThat(List.of(first, second, third)).extracting(workout -> reviews.review(workout.id()).orElseThrow()
                        .exercises().getFirst().targetResult()).extracting(result -> result == null ? null : result.outcome())
                .containsExactly(null, Outcome.MET, Outcome.PARTLY);
    }

    @Test
    void review_routineDoneManyTimes_showsItsHistoryUpToThen() {
        List<StoredWorkout> workouts = IntStream.range(0, 14).mapToObj(day -> workout(day % 7 == 6 ? "Run" : "Legs",
                MONDAY.plusDays(day), entry("Squat (Barbell)", set(100, 5)))).toList();
        WorkoutReviews reviews = training(workouts).workouts();
        assertThat(reviews.review(workouts.get(3).id()).orElseThrow().routineHistory())
                .as("not the ones after it").extracting(WorkoutSummary::stored).isEqualTo(workouts.subList(0, 4));
        assertThat(reviews.review(workouts.get(6).id()).orElseThrow().routineHistory())
                .as("no routine").extracting(WorkoutSummary::stored).containsExactly(workouts.get(6));
        assertThat(reviews.review(workouts.get(12).id()).orElseThrow().routineHistory()).hasSize(12)
                .extracting(WorkoutSummary::stored).doesNotContain(workouts.get(6), workouts.get(13));
    }

    @Test
    void all_sameExerciseTwiceInAWorkout_countsAsOneSession() {
        Training training = training(workout(MONDAY, entry("Squat (Barbell)", set(100, 5)),
                entry("Bench Press (Barbell)", set(80, 5)), entry("Squat (Barbell)", set(80, 10))));
        assertThat(training.lifts().all()).hasSize(2);
        assertThat(training.workouts().all().getFirst().exercises()).isEqualTo(2);
        assertThat(training.workouts().all().getFirst().workingSets()).isEqualTo(3);
    }
}
