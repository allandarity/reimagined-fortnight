package gym.api;

import static gym.api.Dtos.exerciseRef;
import static gym.api.Dtos.muscle;
import static gym.api.Dtos.rounded;
import static gym.api.LiftDtos.comparison;
import static gym.api.LiftDtos.nextTarget;
import static gym.api.LiftDtos.record;
import static gym.api.LiftDtos.sets;
import static gym.api.LiftDtos.targetResult;
import static gym.api.RoutineDtos.routineRef;

import gym.api.generated.model.MuscleSetsDto;
import gym.api.generated.model.ReviewedExerciseDto;
import gym.api.generated.model.WorkoutReviewDto;
import gym.api.generated.model.WorkoutSummaryDto;
import gym.exercises.MuscleGroup;
import gym.workouts.WorkoutReview;
import gym.workouts.WorkoutReview.ReviewedExercise;
import gym.workouts.WorkoutSummary;
import java.util.Map;

final class WorkoutDtos {

    private WorkoutDtos() {
    }

    static WorkoutSummaryDto workoutSummary(WorkoutSummary summary) {
        return new WorkoutSummaryDto(summary.stored().id(), summary.stored().workout().title(),
                summary.stored().workout().startedAt(), (int) summary.minutes(), summary.exercises(),
                summary.workingSets(), rounded(summary.volumeKg()), summary.records(), summary.liftsCompared(),
                summary.liftsImproved(), summary.allOut().tested(), summary.allOut().spare())
                .averageRpe(rounded(summary.averageRpe()))
                .routine(routineRef(summary.routine()))
                .routineMatched(summary.isRoutineMatched());
    }

    static WorkoutReviewDto workoutReview(WorkoutReview review) {
        return new WorkoutReviewDto()
                .summary(workoutSummary(review.summary()))
                .description(review.summary().stored().workout().description())
                .exercises(review.exercises().stream().map(WorkoutDtos::reviewedExercise).toList())
                .muscles(review.muscles().entrySet().stream()
                        .sorted(Map.Entry.<MuscleGroup, Double>comparingByValue().reversed())
                        .map(entry -> new MuscleSetsDto(muscle(entry.getKey()), entry.getValue())).toList())
                .routineHistory(review.routineHistory().stream().map(WorkoutDtos::workoutSummary).toList());
    }

    private static ReviewedExerciseDto reviewedExercise(ReviewedExercise reviewed) {
        return new ReviewedExerciseDto()
                .exercise(exerciseRef(reviewed.exercise()))
                .notes(reviewed.session().notes())
                .sets(sets(reviewed.sets()))
                .comparison(comparison(reviewed.comparison()))
                .records(reviewed.records().stream().map(record -> record(reviewed.exercise(), record)).toList())
                .targetResult(targetResult(reviewed.targetResult()))
                .nextTarget(nextTarget(reviewed.nextTarget()));
    }
}
