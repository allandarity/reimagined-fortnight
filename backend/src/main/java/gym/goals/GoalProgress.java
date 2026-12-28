package gym.goals;

import gym.bodyweight.BodyWeightTrend;
import gym.exercises.Exercise;
import gym.lifts.Lift;
import gym.lifts.OneRepMax;
import gym.lifts.Session;
import java.time.LocalDate;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * How far someone is with a goal. All of it is on the scale of the chart it is drawn on: estimated 1RM for a lift, so that every
 * session counts and not only the ones at that weight, and the smoothed line for body weight.
 *
 * @param exercise  null when it is about body weight
 * @param targetKg  what the goal is worth on that scale
 * @param startKg   where they were on the first day, or right after it when there is nothing older. Null without anything to go by
 * @param currentKg null without anything to go by
 * @param reachedOn null while they are not there yet
 */
public record GoalProgress(Goal goal, @Nullable Exercise exercise, double targetKg, @Nullable Double startKg,
                           @Nullable Double currentKg, @Nullable LocalDate reachedOn) {

    static GoalProgress of(Goal goal, Lift lift) {
        List<Session> sessions = lift.sessions();
        Session start = sessions.stream().filter(session -> !session.date().isAfter(goal.startsOn()))
                .reduce((earlier, later) -> later).orElse(sessions.getFirst());
        // An estimate is no proof, so the weight has to be lifted
        LocalDate reachedOn = sessions.stream().filter(session -> !session.date().isBefore(goal.startsOn()))
                .filter(session -> session.weightedSets()
                        .anyMatch(set -> set.weightKg() >= goal.weightKg() && set.reps() >= goal.reps()))
                .map(Session::date).findFirst().orElse(null);
        return new GoalProgress(goal, lift.exercise(), OneRepMax.estimate(goal.weightKg(), goal.reps()),
                lift.progressAfter(start).currentE1rmKg(), lift.progress().currentE1rmKg(), reachedOn);
    }

    static GoalProgress of(Goal goal, BodyWeightTrend trend) {
        List<BodyWeightTrend.Point> points = trend.points();
        if (points.isEmpty()) {
            return new GoalProgress(goal, null, goal.weightKg(), null, null, null);
        }
        double start = points.stream().filter(point -> !point.entry().date().isAfter(goal.startsOn()))
                .reduce((earlier, later) -> later).orElse(points.getFirst()).trendKg();
        boolean gaining = goal.weightKg() > start;
        // One light day is no lost weight, so it is the line that has to get there
        LocalDate reachedOn = points.stream().filter(point -> !point.entry().date().isBefore(goal.startsOn()))
                .filter(point -> gaining ? point.trendKg() >= goal.weightKg() : point.trendKg() <= goal.weightKg())
                .map(point -> point.entry().date()).findFirst().orElse(null);
        return new GoalProgress(goal, null, goal.weightKg(), start, points.getLast().trendKg(), reachedOn);
    }
}
