package gym.api;

import static gym.api.Dtos.exerciseRef;
import static gym.api.Dtos.muscle;
import static gym.api.Dtos.rounded;
import static gym.api.Dtos.setTarget;
import static gym.api.LiftDtos.nextTarget;
import static gym.api.LiftDtos.trend;
import static gym.api.LiftDtos.volume;

import gym.api.generated.model.AttendanceDto;
import gym.api.generated.model.NextSetDto;
import gym.api.generated.model.PlannedExerciseDto;
import gym.api.generated.model.PlannedMuscleDto;
import gym.api.generated.model.PlannedWorkoutDto;
import gym.api.generated.model.RoutineDetailDto;
import gym.api.generated.model.RoutineDto;
import gym.api.generated.model.RoutineOverviewDto;
import gym.api.generated.model.RoutineRefDto;
import gym.api.generated.model.SuggestedExerciseDto;
import gym.api.generated.model.WeekPlanDto;
import gym.lifts.Lift;
import gym.lifts.Progress;
import gym.routines.Routine;
import gym.routines.RoutineReport;
import gym.routines.Routines;
import gym.routines.WeekPlan;
import gym.training.Training;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** Routines, and the week they are planned in. */
final class RoutineDtos {

    private RoutineDtos() {
    }

    static @Nullable RoutineRefDto routineRef(@Nullable Routine routine) {
        return routine == null ? null : new RoutineRefDto(routine.id(), routine.name());
    }

    static RoutineOverviewDto routineOverview(Routines routines) {
        return new RoutineOverviewDto(routines.all().stream().map(RoutineDtos::routine).toList())
                .nextId(routines.inTurn().stream().findFirst().map(next -> next.routine().id()).orElse(null));
    }

    private static RoutineDto routine(RoutineReport report) {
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
        PlannedExerciseDto dto = new PlannedExerciseDto(exerciseRef(planned.exercise()), planned.sets(),
                nextSets(planned.lift(), planned.sets(), planned.sets()))
                .timesDone(planned.timesDone())
                .timesPossible(possible);
        if (planned.lift() == null) {
            return dto;
        }
        Progress progress = planned.lift().progress();
        return dto.trend(trend(progress.trend()))
                .changePercent(rounded(progress.changePercent()))
                .volume(volume(planned.volume()))
                .nextTarget(nextTarget(planned.lift().nextTarget()));
    }

    static RoutineDetailDto routineDetail(Training training, RoutineReport report) {
        return new RoutineDetailDto()
                .routine(routine(report))
                .workouts(training.workouts().summarize(report.routine().workouts()).stream()
                        .map(WorkoutDtos::workoutSummary).toList())
                .attendance(training.routines().attendance(report.routine()).stream()
                        .map(row -> new AttendanceDto(exerciseRef(row.exercise()), row.planned(), row.sets(),
                                row.volumesKg().stream().map(Dtos::rounded).toList())).toList());
    }

    static WeekPlanDto weekPlan(WeekPlan plan) {
        return new WeekPlanDto(plan.week().start(), plan.week().end(), setTarget(),
                plan.workouts().stream().map(workout -> new PlannedWorkoutDto(workout.date(),
                        routineRef(workout.routine()), workout.lifts().stream().map(RoutineDtos::suggestion).toList()))
                        .toList(),
                plan.muscles().stream().map(planned -> new PlannedMuscleDto(muscle(planned.muscle()),
                        planned.muscle().hasTarget(), rounded(planned.sets()), rounded(planned.usualSets()))).toList());
    }

    private static SuggestedExerciseDto suggestion(WeekPlan.PlannedLift planned) {
        return new SuggestedExerciseDto(exerciseRef(planned.exercise()), planned.sets(), planned.usualSets(),
                nextSets(planned.lift(), planned.usualSets(), planned.sets()))
                .nextTarget(planned.lift() == null ? null : nextTarget(planned.lift().nextTarget()));
    }

    private static List<NextSetDto> nextSets(@Nullable Lift lift, int usual, int sets) {
        return lift == null ? List.of() : lift.nextSets(usual, sets).stream().map(LiftDtos::nextSet).toList();
    }
}
