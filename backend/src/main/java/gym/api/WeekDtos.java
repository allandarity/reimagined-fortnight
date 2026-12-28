package gym.api;

import static gym.api.Dtos.exerciseRef;
import static gym.api.Dtos.muscle;
import static gym.api.Dtos.rounded;
import static gym.api.Dtos.setTarget;
import static gym.api.LiftDtos.comparison;
import static gym.api.LiftDtos.record;
import static gym.api.LiftDtos.trend;

import gym.api.generated.model.DayTotalsDto;
import gym.api.generated.model.LiftComparisonDto;
import gym.api.generated.model.MuscleExerciseDto;
import gym.api.generated.model.MuscleHistoryDto;
import gym.api.generated.model.MuscleHistoryRowDto;
import gym.api.generated.model.MuscleWeekDto;
import gym.api.generated.model.SetBucketDto;
import gym.api.generated.model.WeekAverageDto;
import gym.api.generated.model.WeekReportDto;
import gym.api.generated.model.WeekTotalsDto;
import gym.lifts.Lift;
import gym.lifts.Progress;
import gym.muscles.MuscleHistory;
import gym.shared.Week;
import gym.weeks.SetBucket;
import gym.weeks.WeekReport;
import gym.weeks.WeekTotals;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** Weeks, by themselves and in a row. */
final class WeekDtos {

    private WeekDtos() {
    }

    static WeekReportDto weekReport(WeekReport report) {
        return new WeekReportDto()
                .start(report.week().start())
                .end(report.week().end())
                .firstWeek(startOf(report.firstWeek()))
                .lastWeek(startOf(report.lastWeek()))
                .totals(weekTotals(report.totals()))
                .previous(weekTotals(report.previous()))
                .typical(average(report.typical()))
                .setTarget(setTarget())
                .muscles(report.muscles().stream().map(trained -> new MuscleWeekDto(muscle(trained.muscle()),
                        rounded(trained.sets()), rounded(trained.previousSets()), rounded(trained.typicalSets()))).toList())
                .lifts(report.lifts().stream().map(lift -> new LiftComparisonDto(exerciseRef(lift.exercise()),
                        comparison(lift.comparison()))).toList())
                .records(report.records().stream().map(lift -> record(lift.exercise(), lift.record())).toList())
                .workouts(report.workouts().stream().map(WorkoutDtos::workoutSummary).toList())
                .days(report.days().stream().map(day -> new DayTotalsDto(day.date(), day.workingSets(),
                        rounded(day.volumeKg()), day.setsSoFar(), rounded(day.typicalSetsSoFar()))).toList())
                .repZones(buckets(report.repZones()))
                .effort(buckets(report.effort()));
    }

    private static @Nullable LocalDate startOf(@Nullable Week week) {
        return week == null ? null : week.start();
    }

    private static WeekAverageDto average(WeekReport.Average average) {
        return new WeekAverageDto(rounded(average.workouts()), rounded(average.workingSets()),
                rounded(average.volumeKg()), rounded(average.minutes()));
    }

    private static List<SetBucketDto> buckets(List<SetBucket> buckets) {
        return buckets.stream().map(bucket -> new SetBucketDto(bucket.min(), bucket.sets(),
                rounded(bucket.typicalSets())).max(bucket.max())).toList();
    }

    static WeekTotalsDto weekTotals(WeekTotals totals) {
        return new WeekTotalsDto(totals.week().start(), totals.workouts(), totals.workingSets(), totals.reps(),
                rounded(totals.volumeKg()), (int) totals.minutes(), totals.records(), totals.liftsCompared(),
                totals.liftsImproved()).averageRpe(rounded(totals.averageRpe()));
    }

    static MuscleHistoryDto muscleHistory(MuscleHistory history) {
        return new MuscleHistoryDto(history.weeks().stream().map(Week::start).toList(), setTarget(),
                history.muscles().stream().map(WeekDtos::muscleRow).toList());
    }

    private static MuscleHistoryRowDto muscleRow(MuscleHistory.TrainedMuscle trained) {
        MuscleHistoryRowDto dto = new MuscleHistoryRowDto(muscle(trained.muscle()), trained.muscle().hasTarget(),
                trained.sets(), rounded(trained.recentSets()),
                trained.exercises().stream().map(WeekDtos::contribution).toList())
                .earlierSets(rounded(trained.earlierSets()));
        Lift last = trained.lastLift();
        return last == null ? dto : dto.lastExercise(exerciseRef(last.exercise())).lastTrained(last.lastTrained());
    }

    private static MuscleExerciseDto contribution(MuscleHistory.Contribution contribution) {
        Progress progress = contribution.lift().progress();
        return new MuscleExerciseDto(exerciseRef(contribution.lift().exercise()), rounded(contribution.sets()),
                trend(progress.trend())).changePercent(rounded(progress.changePercent()));
    }
}
