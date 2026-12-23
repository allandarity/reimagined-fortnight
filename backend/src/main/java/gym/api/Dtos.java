package gym.api;

import gym.api.generated.model.*;
import gym.application.ImportWorkouts;
import gym.domain.BodyWeightTrend;
import gym.domain.Comparison;
import gym.domain.Exercise;
import gym.domain.Friend;
import gym.domain.ImportRecord;
import gym.domain.Invite;
import gym.domain.Lift;
import gym.domain.LiftAdvice;
import gym.domain.LiftVolume;
import gym.domain.LoggedSet;
import gym.domain.MuscleGroup;
import gym.domain.NextTarget;
import gym.domain.PersonalRecord;
import gym.domain.PhotoDiary;
import gym.domain.RepRange;
import gym.domain.Routine;
import gym.domain.RoutineReport;
import gym.domain.Session;
import gym.domain.SetBucket;
import gym.domain.TrainingLog;
import gym.domain.Week;
import gym.domain.WeekPlan;
import gym.domain.WeekReport;
import gym.domain.WorkoutReview;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

/**
 * From the domain to what the contract promises. Enums go by value, because the generator changes some constant names.
 */
final class Dtos {

    private static final int REJECTED_ROWS_SHOWN = 50;

    private Dtos() {
    }

    static ImportResultDto importResult(ImportWorkouts.Result result) {
        return new ImportResultDto()
                .summary(importSummary(result.record()))
                .rejectedRows(result.rejectedRows().stream().limit(REJECTED_ROWS_SHOWN)
                        .map(row -> new RejectedRowDto(row.line(), row.reason())).toList())
                .newExercises(result.newExercises().stream().map(Dtos::exerciseRef).toList())
                .latestWorkoutId(result.latestWorkoutId());
    }

    static ImportSummaryDto importSummary(ImportRecord record) {
        return new ImportSummaryDto(record.id(), record.fileName(), record.importedAt().atOffset(ZoneOffset.UTC),
                record.rowsRead(), record.workoutsAdded(), record.workoutsUpdated(), record.workoutsUnchanged(),
                record.rowsRejected());
    }

    static WeekReportDto weekReport(WeekReport report) {
        return new WeekReportDto()
                .start(report.week().start())
                .end(report.week().end())
                .firstWeek(startOf(report.firstWeek()))
                .lastWeek(startOf(report.lastWeek()))
                .totals(weekTotals(report.totals()))
                .previous(weekTotals(report.previous()))
                .typical(new WeekAverageDto(rounded(report.typical().workouts()),
                        rounded(report.typical().workingSets()), rounded(report.typical().volumeKg()),
                        rounded(report.typical().minutes())))
                .setTarget(setTarget())
                .muscles(report.muscles().stream().map(muscle -> new MuscleWeekDto(muscle(muscle.muscle()),
                        rounded(muscle.sets()), rounded(muscle.previousSets()), rounded(muscle.typicalSets()))).toList())
                .lifts(report.lifts().stream().map(lift -> new LiftComparisonDto(exerciseRef(lift.exercise()),
                        comparison(lift.comparison()))).toList())
                .records(report.records().stream().map(lift -> record(lift.exercise(), lift.record())).toList())
                .workouts(report.workouts().stream().map(Dtos::workoutSummary).toList())
                .days(report.days().stream().map(day -> new DayTotalsDto(day.date(), day.workingSets(),
                        rounded(day.volumeKg()), day.setsSoFar(), rounded(day.typicalSetsSoFar()))).toList())
                .repZones(buckets(report.repZones()))
                .effort(buckets(report.effort()));
    }

    private static List<SetBucketDto> buckets(List<SetBucket> buckets) {
        return buckets.stream().map(bucket -> new SetBucketDto(bucket.min(), bucket.sets(),
                rounded(bucket.typicalSets())).max(bucket.max())).toList();
    }

    private static LocalDate startOf(Week week) {
        return week == null ? null : week.start();
    }

    static WeekTotalsDto weekTotals(WeekReport.Totals totals) {
        return new WeekTotalsDto(totals.week().start(), totals.workouts(), totals.workingSets(), totals.reps(),
                rounded(totals.volumeKg()), (int) totals.minutes(), totals.records(), totals.liftsCompared(),
                totals.liftsImproved()).averageRpe(rounded(totals.averageRpe()));
    }

    static MuscleHistoryDto muscleHistory(WeekReport.MuscleHistory history) {
        return new MuscleHistoryDto(history.weeks().stream().map(Week::start).toList(), setTarget(),
                history.muscles().stream().map(row -> new MuscleHistoryRowDto(muscle(row.muscle()),
                        row.muscle().hasTarget(), row.sets(), rounded(row.recentSets()), row.exercises().stream().map(Dtos::contribution).toList())
                        .earlierSets(rounded(row.earlierSets()))).toList());
    }

    private static MuscleExerciseDto contribution(WeekReport.Contribution contribution) {
        Lift.Progress progress = contribution.lift().progress();
        return new MuscleExerciseDto(exerciseRef(contribution.lift().exercise()), rounded(contribution.sets()),
                TrendDto.fromValue(progress.trend().name())).changePercent(rounded(progress.changePercent()));
    }

    private static SetTargetDto setTarget() {
        return new SetTargetDto(WeekReport.TARGET_SETS_MIN, WeekReport.TARGET_SETS_MAX);
    }

    static LiftStatusDto liftStatus(TrainingLog log, Lift lift) {
        Lift.Progress progress = lift.progress();
        return new LiftStatusDto(exerciseRef(lift.exercise()), lift.sessions().size(), lift.lastTrained(),
                TrendDto.fromValue(progress.trend().name()), progress.sessionsSinceBest(),
                progress.recentE1rmKg().stream().map(Dtos::rounded).toList(), volume(log.volume(lift)))
                .changePercent(rounded(progress.changePercent()))
                .currentE1rmKg(rounded(progress.currentE1rmKg()))
                .bestE1rmKg(rounded(progress.bestE1rmKg()))
                .bestE1rmDate(progress.bestE1rmDate())
                .nextTarget(nextTarget(lift.nextTarget()))
                .advice(advice(log.advice(lift)));
    }

    private static LiftAdviceDto advice(LiftAdvice advice) {
        return advice == null ? null : new LiftAdviceDto(LiftActionDto.fromValue(advice.action().name()),
                advice.daysBetween(), advice.allOut().tested(), advice.allOut().spare(), rounded(advice.muscleSets()),
                repRange(advice.otherReps()))
                .firstSetReps(advice.drop() == null ? null : advice.drop().firstSet())
                .secondSetReps(advice.drop() == null ? null : advice.drop().secondSet());
    }

    private static LiftVolumeDto volume(LiftVolume volume) {
        if (volume == null) {
            return null;
        }
        LiftVolumeDto dto = new LiftVolumeDto(rounded(volume.recent().volumeKg()), rounded(volume.recent().sets()),
                rounded(volume.recent().reps()), rounded(volume.lastSessionKg()))
                .sessionBeforeKg(rounded(volume.sessionBeforeKg()))
                .changePercent(rounded(volume.changePercent()));
        LiftVolume.Block before = volume.before();
        return before == null ? dto : dto.beforeKg(rounded(before.volumeKg())).beforeSets(rounded(before.sets()))
                .beforeReps(rounded(before.reps()));
    }

    static ExerciseDto exercise(Lift lift) {
        Exercise exercise = lift.exercise();
        return new ExerciseDto(exercise.id(), exercise.name(), muscle(exercise.muscles().primary()),
                exercise.muscles().secondary().stream().map(Dtos::muscle).toList(), exercise.customMuscles(),
                lift.sessions().size(), lift.workingSets(), lift.lastTrained())
                .customRepRange(exercise.customRepRange() == null ? null : repRange(exercise.customRepRange()))
                .heaviestKg(rounded(lift.heaviestKg()))
                .bestE1rmKg(rounded(lift.progress().bestE1rmKg()));
    }

    static ExerciseDetailDto exerciseDetail(TrainingLog log, Lift lift) {
        return new ExerciseDetailDto()
                .exercise(exercise(lift))
                .status(lift.heaviestKg() == null ? null : liftStatus(log, lift))
                .sessions(lift.sessions().stream().map(session -> session(lift, session)).toList())
                .repBests(lift.repBests().stream().map(best -> new RepBestDto(best.reps(), rounded(best.weightKg()),
                        best.date()).recentWeightKg(rounded(best.recentWeightKg()))).toList())
                .records(lift.records().reversed().stream().map(record -> record(lift.exercise(), record)).toList());
    }

    private static ExerciseSessionDto session(Lift lift, Session session) {
        return new ExerciseSessionDto(session.workoutId(), session.startedAt(), rounded(session.volumeKg()),
                session.workingSets().size(), session.reps(), checked(lift.checkedSets(session)))
                .e1rmKg(rounded(session.e1rmKg()))
                .topSet(set(session.topSet()))
                .averageRpe(rounded(session.averageRpe()))
                .notes(session.notes());
    }

    static WorkoutSummaryDto workoutSummary(WorkoutReview.Summary summary) {
        return new WorkoutSummaryDto(summary.stored().id(), summary.stored().workout().title(),
                summary.stored().workout().startedAt(), (int) summary.minutes(), summary.exercises(),
                summary.workingSets(), rounded(summary.volumeKg()), summary.records(), summary.liftsCompared(),
                summary.liftsImproved(), summary.allOut().tested(), summary.allOut().spare())
                .averageRpe(rounded(summary.averageRpe()))
                .routine(routineRef(summary.routine()))
                .routineMatched(summary.isRoutineMatched());
    }

    static RoutineRefDto routineRef(Routine routine) {
        return routine == null ? null : new RoutineRefDto(routine.id(), routine.name());
    }

    static RoutineDto routine(RoutineReport report) {
        Routine routine = report.routine();
        int possible = routine.recentWorkouts().size();
        return new RoutineDto()
                .id(routine.id())
                .name(routine.name())
                .saved(routine.saved())
                .learnable(routine.learnable())
                .current(report.current())
                .sessions(routine.workouts().size())
                .lastDone(routine.lastDone())
                .daysBetween(routine.daysBetween())
                .volumesKg(report.volumesKg().stream().map(Dtos::rounded).toList())
                .exercises(report.plan().stream().map(planned -> plannedExercise(planned, possible)).toList());
    }

    private static PlannedExerciseDto plannedExercise(RoutineReport.PlannedLift planned, int possible) {
        PlannedExerciseDto dto = new PlannedExerciseDto(exerciseRef(planned.exercise()), planned.sets())
                .timesDone(planned.timesDone())
                .timesPossible(possible);
        if (planned.lift() == null) {
            return dto;
        }
        Lift.Progress progress = planned.lift().progress();
        return dto.trend(TrendDto.fromValue(progress.trend().name()))
                .changePercent(rounded(progress.changePercent()))
                .volume(volume(planned.volume()))
                .nextTarget(nextTarget(planned.lift().nextTarget()));
    }

    static RoutineDetailDto routineDetail(RoutineReport.Detail detail) {
        return new RoutineDetailDto()
                .routine(routine(detail.report()))
                .workouts(detail.workouts().stream().map(Dtos::workoutSummary).toList())
                .attendance(detail.attendance().stream().map(row -> new AttendanceDto(exerciseRef(row.exercise()),
                        row.planned(), row.sets(), row.volumesKg().stream().map(Dtos::rounded).toList())).toList());
    }

    static WeekPlanDto weekPlan(WeekPlan plan) {
        return new WeekPlanDto(plan.week().start(), plan.week().end(), setTarget(),
                plan.workouts().stream().map(workout -> new PlannedWorkoutDto(workout.date(),
                        routineRef(workout.routine()), workout.lifts().stream().map(Dtos::suggestion).toList())).toList(),
                plan.muscles().stream().map(muscle -> new PlannedMuscleDto(muscle(muscle.muscle()),
                        muscle.muscle().hasTarget(), rounded(muscle.sets()), rounded(muscle.usualSets()))).toList());
    }

    private static SuggestedExerciseDto suggestion(WeekPlan.PlannedLift planned) {
        return new SuggestedExerciseDto(exerciseRef(planned.exercise()), planned.sets(), planned.usualSets())
                .nextTarget(planned.lift() == null ? null : nextTarget(planned.lift().nextTarget()));
    }

    static FriendDto friend(Friend friend) {
        return new FriendDto(friend.id().value(), friend.name(), friend.since().atOffset(ZoneOffset.UTC));
    }

    static InviteDto invite(Invite invite) {
        return new InviteDto(invite.token(), invite.expiresAt().atOffset(ZoneOffset.UTC));
    }

    static WorkoutReviewDto workoutReview(WorkoutReview review) {
        return new WorkoutReviewDto()
                .summary(workoutSummary(review.summary()))
                .description(review.summary().stored().workout().description())
                .exercises(review.exercises().stream().map(reviewed -> new ReviewedExerciseDto()
                        .exercise(exerciseRef(reviewed.exercise()))
                        .notes(reviewed.session().notes())
                        .sets(checked(reviewed.sets()))
                        .comparison(comparison(reviewed.comparison()))
                        .records(reviewed.records().stream().map(record -> record(reviewed.exercise(), record)).toList())
                        .nextTarget(nextTarget(reviewed.nextTarget()))).toList())
                .muscles(review.muscles().entrySet().stream()
                        .sorted(Map.Entry.<MuscleGroup, Double>comparingByValue().reversed())
                        .map(entry -> new MuscleSetsDto(muscle(entry.getKey()), entry.getValue())).toList())
                .routineHistory(review.routineHistory().stream().map(Dtos::workoutSummary).toList());
    }

    static BodyWeightSeriesDto bodyWeights(BodyWeightTrend trend) {
        return new BodyWeightSeriesDto(trend.points().stream().map(point -> new BodyWeightEntryDto(
                point.entry().date(), rounded(point.entry().weightKg()), rounded(point.trendKg()))).toList())
                .weeklyChangeKg(rounded(trend.weeklyChangeKg()));
    }

    static PhotoDiaryDto photoDiary(PhotoDiary diary) {
        return new PhotoDiaryDto(diary.entries().stream().map(entry -> new ProgressPhotoDto(entry.photo().takenOn(),
                PoseDto.fromValue(entry.photo().pose().name())).weightKg(rounded(entry.weightKg()))
                .weekWeightKg(rounded(entry.weekWeightKg()))).toList()).dueOn(diary.dueOn())
                .photoDay(diary.photoDay() == null ? null : WeekdayDto.valueOf(diary.photoDay().name()));
    }

    private static ExerciseRefDto exerciseRef(Exercise exercise) {
        return new ExerciseRefDto(exercise.id(), exercise.name(), muscle(exercise.muscles().primary()));
    }

    private static ComparisonDto comparison(Comparison comparison) {
        Comparison.Performance now = comparison.current();
        Comparison.Performance before = comparison.previous();
        ComparisonDto dto = new ComparisonDto(VerdictDto.fromValue(comparison.verdict().name()), rounded(now.volumeKg()))
                .changePercent(rounded(comparison.changePercent()))
                .e1rmKg(rounded(now.e1rmKg()))
                .topSet(set(now.topSet()));
        return before == null ? dto : dto.previousE1rmKg(rounded(before.e1rmKg()))
                .previousVolumeKg(rounded(before.volumeKg()))
                .previousTopSet(set(before.topSet()))
                .previousDate(before.date());
    }

    private static PersonalRecordDto record(Exercise exercise, PersonalRecord record) {
        return new PersonalRecordDto(RecordKindDto.fromValue(record.kind().name()), exerciseRef(exercise),
                record.workoutId(), record.date(), rounded(record.set().weightKg()), record.set().reps(),
                rounded(record.value())).previousValue(rounded(record.previousValue()));
    }

    private static NextTargetDto nextTarget(NextTarget target) {
        return target == null ? null : new NextTargetDto(TargetReasonDto.fromValue(target.reason().name()),
                rounded(target.weightKg()), target.reps(), repRange(target.range()), target.customRange(),
                target.basedOn(), target.skippedLightDay(), sets(target.lastSets()));
    }

    private static RepRangeDto repRange(RepRange range) {
        return new RepRangeDto(range.min(), range.max());
    }

    private static List<LoggedSetDto> sets(List<LoggedSet> sets) {
        return sets.stream().map(Dtos::set).toList();
    }

    private static List<LoggedSetDto> checked(List<Lift.CheckedSet> sets) {
        return sets.stream().map(checked -> set(checked.set()).spareReps(checked.spareReps())
                .expectedReps(checked.expectedReps())).toList();
    }

    private static LoggedSetDto set(LoggedSet set) {
        return set == null ? null : new LoggedSetDto(SetTypeDto.fromValue(set.type().name()))
                .weightKg(rounded(set.weightKg())).reps(set.reps()).distanceKm(rounded(set.distanceKm()))
                .durationSeconds(set.durationSeconds()).rpe(set.rpe());
    }

    private static MuscleGroupDto muscle(MuscleGroup muscle) {
        return MuscleGroupDto.fromValue(muscle.name());
    }

    /** Two decimals are enough for anything on a bar, and spare the reader 66.66666666666667. */
    private static Double rounded(Double value) {
        return value == null ? null : Math.round(value * 100) / 100.0;
    }
}
