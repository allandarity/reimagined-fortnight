package gym.goals;

import gym.bodyweight.BodyWeightTrend;
import gym.bodyweight.TrackBodyWeight;
import gym.exercises.Exercise;
import gym.exercises.ExerciseRepository;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import gym.training.ReviewTraining;
import gym.training.Training;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Goals are for the person who set them only, so nothing here takes someone else. */
@Service
public class SetGoals {

    private final GoalRepository goals;
    private final ExerciseRepository exercises;
    private final ReviewTraining training;
    private final TrackBodyWeight bodyWeight;

    SetGoals(GoalRepository goals, ExerciseRepository exercises, ReviewTraining training, TrackBodyWeight bodyWeight) {
        this.goals = goals;
        this.exercises = exercises;
        this.training = training;
        this.bodyWeight = bodyWeight;
    }

    /** The shortest period first. A lift of which every workout was removed is left out, as there is nothing to say about it. */
    @Transactional(readOnly = true)
    public List<GoalProgress> of(UserId user) {
        List<Goal> all = goals.findByUserIdOrderByMonths(user.value());
        if (all.isEmpty()) {
            return List.of();
        }
        Training log = training.of(user, null);
        BodyWeightTrend weight = bodyWeight.trendOf(user, null);
        return all.stream().flatMap(goal -> goal.exerciseId() == null
                ? Stream.of(GoalProgress.of(goal, weight))
                : log.lifts().find(goal.exerciseId()).stream().map(lift -> GoalProgress.of(goal, lift))).toList();
    }

    @Transactional
    public void set(UserId user, Goal goal) {
        if (goal.exerciseId() != null) {
            exercises.findByIdAndUserId(goal.exerciseId(), user.value()).orElseThrow(Exercise::notFound);
        }
        goals.save(goal.id(), user.value(), goal.exerciseId(), goal.weightKg(), goal.reps(), goal.months(), goal.startsOn());
    }

    @Transactional
    public void delete(UserId user, UUID goalId) {
        if (goals.deleteByUserIdAndId(user.value(), goalId) == 0) {
            throw new NotFoundException("This goal doesn't exist, or it was removed.");
        }
    }
}
