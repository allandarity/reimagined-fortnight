package gym.weeks;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.training;
import static gym.Shorthand.warmUp;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import gym.exercises.MuscleGroup;
import gym.lifts.Comparison.Verdict;
import gym.shared.Week;
import gym.weeks.WeekReport.TrainedMuscle;
import org.junit.jupiter.api.Test;

class WeekReportsTest {

    private static final Week WEEK = new Week(MONDAY);

    @Test
    void report_musclesThatAssist_countForHalfASet() {
        var report = training(workout(MONDAY,
                entry("Bench Press (Barbell)", warmUp(40, 10), set(80, 8), set(80, 8)),
                entry("Triceps Pushdown", set(20, 10)))).weeks().report(WEEK);
        assertThat(report.muscles()).contains(
                new TrainedMuscle(MuscleGroup.CHEST, 2, 0, 0),
                new TrainedMuscle(MuscleGroup.TRICEPS, 2, 0, 0),
                new TrainedMuscle(MuscleGroup.SHOULDERS, 1, 0, 0));
        assertThat(report.totals().workingSets()).isEqualTo(3);
        assertThat(report.totals().volumeKg()).isEqualTo(2 * 80 * 8 + 20 * 10);
    }

    @Test
    void report_muscleSkippedThisWeek_showsUpAsZero() {
        var report = training(workout(MONDAY.minusWeeks(1), entry("Leg Extension (Machine)", set(50, 10))),
                workout(MONDAY, entry("Bench Press (Barbell)", set(80, 8)))).weeks().report(WEEK);
        assertThat(report.muscles()).contains(new TrainedMuscle(MuscleGroup.QUADS, 0, 1, 1));
    }

    @Test
    void report_liftSkippedForWeeks_comparesItsBestWithTheLastWeekItWasTrained() {
        var report = training(workout(MONDAY.minusWeeks(3), entry("Squat (Barbell)", set(100, 10))),
                workout(MONDAY, entry("Squat (Barbell)", set(90, 10))),
                workout(MONDAY.plusDays(3), entry("Squat (Barbell)", set(110, 10)))).weeks().report(WEEK);
        assertThat(report.lifts()).singleElement().satisfies(lift -> {
            assertThat(lift.comparison().verdict()).isEqualTo(Verdict.UP);
            assertThat(lift.comparison().changePercent()).isEqualTo(10, within(0.001));
            assertThat(lift.comparison().previous().date()).isEqualTo(MONDAY.minusWeeks(3));
        });
        assertThat(report.totals().liftsCompared()).isEqualTo(1);
        assertThat(report.totals().liftsImproved()).isEqualTo(1);
    }

    @Test
    void report_newLift_isNotCountedAsCompared() {
        var totals = training(workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).weeks().report(WEEK).totals();
        assertThat(totals.liftsCompared()).isZero();
    }

    @Test
    void report_highReps_comparesSetAgainstSet() {
        var report = training(workout(MONDAY.minusWeeks(1), entry("Seated Calf Raise", set(60, 18))),
                workout(MONDAY, entry("Seated Calf Raise", set(60, 20)))).weeks().report(WEEK);
        assertThat(report.lifts().getFirst().comparison().verdict()).isEqualTo(Verdict.UP);
        assertThat(report.lifts().getFirst().comparison().changePercent()).isNull();
    }

    @Test
    void last_emptyWeekInBetween_staysVisible() {
        var weeks = training(workout(MONDAY.minusWeeks(2), entry("Squat (Barbell)", set(100, 5))),
                workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).weeks().last(12);
        assertThat(weeks).extracting(WeekTotals::workouts).containsExactly(1, 0, 1);
    }

    @Test
    void report_shortLog_typicalWeekOnlyLooksAsFarBackAsTheLogGoes() {
        var report = training(workout(MONDAY.minusWeeks(1), entry("Squat (Barbell)", set(100, 5), set(100, 5))),
                workout(MONDAY, entry("Squat (Barbell)", set(100, 5)))).weeks().report(WEEK);
        assertThat(report.typical().workingSets()).isEqualTo(2);
    }

    @Test
    void report_severalWorkoutsInAWeek_countsSetsByDayRepsAndEffort() {
        String bench = "Bench Press (Barbell)";
        WeekReport week = training(workout(MONDAY, entry(bench, set(80, 5, 9), set(80, 8, 10))),
                workout(MONDAY.plusDays(7), entry(bench, set(80, 5, 8))),
                workout(MONDAY.plusDays(9), entry(bench, set(60, 12), set(60, 20))))
                .weeks().report(WEEK.next());
        assertThat(week.days()).extracting(WeekReport.Day::setsSoFar).containsExactly(1, 1, 3, 3, 3, 3, 3);
        assertThat(week.days()).extracting(WeekReport.Day::typicalSetsSoFar).containsOnly(2.0);
        assertThat(week.repZones()).extracting(SetBucket::sets).containsExactly(1, 0, 1, 1);
        assertThat(week.repZones()).extracting(SetBucket::typicalSets).containsExactly(1.0, 1.0, 0.0, 0.0);
        assertThat(week.effort()).extracting(SetBucket::sets).containsExactly(0, 1, 0, 0);
        assertThat(week.workouts()).hasSize(2);
    }
}
