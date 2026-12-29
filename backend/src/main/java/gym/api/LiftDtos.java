package gym.api;

import static gym.api.Dtos.exerciseRef;
import static gym.api.Dtos.muscle;
import static gym.api.Dtos.repRange;
import static gym.api.Dtos.rounded;
import static gym.api.Dtos.set;

import gym.api.generated.model.ComparisonDto;
import gym.api.generated.model.ExerciseDetailDto;
import gym.api.generated.model.ExerciseDto;
import gym.api.generated.model.ExerciseSessionDto;
import gym.api.generated.model.LiftStatusDto;
import gym.api.generated.model.LiftVolumeDto;
import gym.api.generated.model.LoggedSetDto;
import gym.api.generated.model.NextSetDto;
import gym.api.generated.model.NextSetKindDto;
import gym.api.generated.model.NextTargetDto;
import gym.api.generated.model.PersonalRecordDto;
import gym.api.generated.model.RecordKindDto;
import gym.api.generated.model.RepBestDto;
import gym.api.generated.model.SetTypeDto;
import gym.api.generated.model.TargetOutcomeDto;
import gym.api.generated.model.TargetReasonDto;
import gym.api.generated.model.TargetResultDto;
import gym.api.generated.model.TrendDto;
import gym.api.generated.model.VerdictDto;
import gym.exercises.Exercise;
import gym.lifts.CheckedSet;
import gym.lifts.Comparison;
import gym.lifts.Lift;
import gym.lifts.LiftVolume;
import gym.lifts.NextSet;
import gym.lifts.NextTarget;
import gym.lifts.PersonalRecord;
import gym.lifts.Progress;
import gym.lifts.Session;
import gym.lifts.SpareReps;
import gym.lifts.TargetResult;
import gym.lifts.Trend;
import gym.training.Training;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** Everything about one exercise. */
final class LiftDtos {

    private LiftDtos() {
    }

    static ExerciseDto exercise(Lift lift) {
        Exercise exercise = lift.exercise();
        return new ExerciseDto(exercise.id(), exercise.name(), muscle(exercise.muscles().primary()),
                exercise.muscles().secondary().stream().map(Dtos::muscle).toList(), exercise.customMuscles(),
                lift.sessions().size(), lift.workingSets(), lift.lastTrained())
                .customRepRange(repRange(exercise.customRepRange()))
                .heaviestKg(rounded(lift.heaviestKg()))
                .bestE1rmKg(rounded(lift.progress().bestE1rmKg()));
    }

    static ExerciseDetailDto exerciseDetail(Training training, Lift lift) {
        return new ExerciseDetailDto()
                .exercise(exercise(lift))
                .status(lift.heaviestKg() == null ? null : liftStatus(training, lift))
                .sessions(lift.sessions().stream().map(session -> session(lift, session)).toList())
                .repBests(lift.repBests().stream().map(best -> new RepBestDto(best.reps(), rounded(best.weightKg()),
                        best.date()).recentWeightKg(rounded(best.recentWeightKg()))).toList())
                .records(lift.records().reversed().stream().map(record -> record(lift.exercise(), record)).toList());
    }

    private static ExerciseSessionDto session(Lift lift, Session session) {
        return new ExerciseSessionDto(session.workoutId(), session.startedAt(), rounded(session.volumeKg()),
                session.workingSets().size(), session.reps(), sets(lift.checkedSets(session)))
                .e1rmKg(rounded(session.e1rmKg()))
                .currentE1rmKg(rounded(lift.progressAfter(session).currentE1rmKg()))
                .topSet(set(session.topSet()))
                .averageRpe(rounded(session.averageRpe()))
                .notes(session.notes());
    }

    static LiftStatusDto liftStatus(Training training, Lift lift) {
        Progress progress = lift.progress();
        SpareReps.Count allOut = lift.allOutSets();
        return new LiftStatusDto(exerciseRef(lift.exercise()), lift.sessions().size(), lift.lastTrained(),
                trend(progress.trend()), progress.sessionsSinceBest(),
                progress.recentE1rmKg().stream().map(Dtos::rounded).toList(), volume(training.lifts().volume(lift)),
                allOut.tested(), allOut.spare())
                .changePercent(rounded(progress.changePercent()))
                .currentE1rmKg(rounded(progress.currentE1rmKg()))
                .bestE1rmKg(rounded(progress.bestE1rmKg()))
                .bestE1rmDate(progress.bestE1rmDate())
                .nextTarget(nextTarget(lift.nextTarget()));
    }

    static TrendDto trend(Trend trend) {
        return TrendDto.fromValue(trend.name());
    }

    static @Nullable LiftVolumeDto volume(@Nullable LiftVolume volume) {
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

    static @Nullable NextTargetDto nextTarget(@Nullable NextTarget target) {
        return target == null ? null : new NextTargetDto(TargetReasonDto.fromValue(target.reason().name()),
                rounded(target.weightKg()), target.reps(), repRange(target.range()), target.customRange(),
                target.basedOn(), target.skippedLightDay(), target.lastSets().stream().map(Dtos::set).toList(),
                target.repsSoFar());
    }

    static @Nullable TargetResultDto targetResult(@Nullable TargetResult result) {
        return result == null ? null : new TargetResultDto(TargetOutcomeDto.fromValue(result.outcome().name()),
                rounded(result.target().weightKg()), result.target().reps());
    }

    static NextSetDto nextSet(NextSet next) {
        return new NextSetDto(NextSetKindDto.fromValue(next.kind().name()),
                SetTypeDto.fromValue(next.type().name()), next.reps())
                .weightKg(rounded(next.weightKg())).doneOn(next.doneOn());
    }

    static ComparisonDto comparison(Comparison comparison) {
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

    static PersonalRecordDto record(Exercise exercise, PersonalRecord record) {
        return new PersonalRecordDto(RecordKindDto.fromValue(record.kind().name()), exerciseRef(exercise),
                record.workoutId(), record.date(), rounded(record.set().weightKg()), record.set().reps(),
                rounded(record.value())).previousValue(rounded(record.previousValue()));
    }

    static List<LoggedSetDto> sets(List<CheckedSet> sets) {
        return sets.stream().map(checked -> set(checked.set()).spareReps(checked.spareReps())
                .expectedReps(checked.expectedReps())).toList();
    }
}
