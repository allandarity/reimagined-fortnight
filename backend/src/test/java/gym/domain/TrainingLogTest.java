package gym.domain;

import static gym.domain.Training.MONDAY;
import static gym.domain.Training.entry;
import static gym.domain.Training.log;
import static gym.domain.Training.set;
import static gym.domain.Training.warmUp;
import static gym.domain.Training.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.domain.Comparison.Verdict;
import gym.domain.WeekReport.MuscleSets;
import java.util.List;
import org.junit.jupiter.api.Test;

class TrainingLogTest {

    private static final Week WEEK = new Week(MONDAY);

    @Test
    void countsAssistingMusclesForHalfASet() {
        var report = log(workout(MONDAY,
                entry("Bench Press (Barbell)", warmUp(40, 10), set(80, 8), set(80, 8)),
                entry("Triceps Pushdown", set(20, 10)))).week(WEEK);
        assertThat(report.muscles()).contains(
                new MuscleSets(MuscleGroup.CHEST, 2, 0, 0),
                new MuscleSets(MuscleGroup.TRICEPS, 2, 0, 0),
                new MuscleSets(MuscleGroup.SHOULDERS, 1, 0, 0));
        assertThat(report.totals().workingSets()).isEqualTo(3);
        assertThat(report.totals().volumeKg()).isEqualTo(2 * 80 * 8 + 20 * 10);
    }

    @Test
    void aMuscleThatWasSkippedThisWeekShowsUpAsZero() {
        var report = log(workout(MONDAY.minusWeeks(1), entry("Leg Extension (Machine)", set(50, 10))),
                workout(MONDAY, entry("Bench Press (Barbell)", set(80, 8)))).week(WEEK);
        assertThat(report.muscles()).contains(new MuscleSets(MuscleGroup.QUADS, 0, 1, 1));
    }

    @Test
    void comparesTheBestOfTheWeekWithTheLastWeekTheLiftWasTrained() {
        var report = log(workout(MONDAY.minusWeeks(3), entry("Squat (Barbell)", set(100, 10))),
                workout(MONDAY, entry("Squat (Barbell)", set(90, 10))),
                workout(MONDAY.plusDays(3), entry("Squat (Barbell)", set(110, 10)))).week(WEEK);
        assertThat(report.lifts()).singleElement().satisfies(lift -> {
            assertThat(lift.comparison().verdict()).isEqualTo(Verdict.UP);
            assertThat(lift.comparison().changePercent()).isEqualTo(10, within(0.001));
            assertThat(lift.comparison().previous().date()).isEqualTo(MONDAY.minusWeeks(3));
        });
        assertThat(report.totals().liftsCompared()).isEqualTo(1);
        assertThat(report.totals().liftsImproved()).isEqualTo(1);
    }

    @Test
    void newLiftsAreNotCountedAsCompared() {
        var totals = log(workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).week(WEEK).totals();
        assertThat(totals.liftsCompared()).isZero();
    }

    @Test
    void highRepsAreComparedSetAgainstSet() {
        var report = log(workout(MONDAY.minusWeeks(1), entry("Seated Calf Raise", set(60, 18))),
                workout(MONDAY, entry("Seated Calf Raise", set(60, 20)))).week(WEEK);
        assertThat(report.lifts().getFirst().comparison().verdict()).isEqualTo(Verdict.UP);
        assertThat(report.lifts().getFirst().comparison().changePercent()).isNull();
    }

    @Test
    void emptyWeeksStayVisible() {
        var weeks = log(workout(MONDAY.minusWeeks(2), entry("Squat (Barbell)", set(100, 5))),
                workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).recentWeeks(12);
        assertThat(weeks).extracting(WeekReport.Totals::workouts).containsExactly(1, 0, 1);
    }

    @Test
    void theUsualWeekOnlyLooksAsFarBackAsTheLogGoes() {
        var report = log(workout(MONDAY.minusWeeks(1), entry("Squat (Barbell)", set(100, 5), set(100, 5))),
                workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).week(WEEK);
        assertThat(report.typical().workingSets()).isEqualTo(2);
    }

    @Test
    void sundayBelongsToTheWeekThatStartedOnMonday() {
        assertThat(Week.of(MONDAY.plusDays(6))).isEqualTo(WEEK);
        assertThat(Week.of(MONDAY.plusDays(7))).isEqualTo(new Week(MONDAY.plusDays(7)));
    }

    @Test
    void onlyTheLatestSessionOfAnExerciseGetsATarget() {
        StoredWorkout first = workout(MONDAY, entry("Squat (Barbell)", set(100, 5)));
        StoredWorkout second = workout(MONDAY.plusDays(2), entry("Squat (Barbell)", set(100, 6)));
        TrainingLog log = log(first, second);
        assertThat(log.review(first.id()).orElseThrow().exercises().getFirst().nextTarget()).isNull();
        assertThat(log.review(second.id()).orElseThrow().exercises().getFirst().nextTarget()).isNotNull();
    }

    @Test
    void anExerciseDoneTwiceInAWorkoutIsOneSession() {
        TrainingLog log = log(workout(MONDAY, entry("Squat (Barbell)", set(100, 5)),
                entry("Bench Press (Barbell)", set(80, 5)), entry("Squat (Barbell)", set(80, 10))));
        assertThat(log.lifts()).hasSize(2);
        assertThat(log.workouts().getFirst().exercises()).isEqualTo(2);
        assertThat(log.workouts().getFirst().workingSets()).isEqualTo(3);
    }

    @Test
    void anEmptyLogHasAnswersToo() {
        TrainingLog log = new TrainingLog(List.of(), java.util.Map.of(), List.of());
        assertThat(log.recentWeeks(12)).isEmpty();
        assertThat(log.currentLifts()).isEmpty();
        assertThat(log.muscleHistory(12).weeks()).isEmpty();
        assertThat(log.week(WEEK).totals().workouts()).isZero();
    }
}
