package gym.steps;

import gym.friends.ShareTraining;
import gym.shared.NotFoundException;
import gym.shared.UserId;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrackSteps {

    private final DailyStepsRepository steps;
    private final StepGoalRepository goals;
    private final ShareTraining sharing;

    TrackSteps(DailyStepsRepository steps, StepGoalRepository goals, ShareTraining sharing) {
        this.steps = steps;
        this.goals = goals;
        this.sharing = sharing;
    }

    /** @param person a friend, or null for their own */
    @Transactional(readOnly = true)
    public StepDiary diaryOf(UserId viewer, @Nullable UUID person) {
        UUID user = sharing.visibleTo(viewer, person).value();
        return StepDiary.of(steps.findByUserIdOrderByDate(user), goals.findByUserIdOrderByStartsOn(user));
    }

    @Transactional
    public void record(UserId user, DailySteps entry) {
        steps.save(user.value(), entry.date(), entry.steps());
    }

    @Transactional
    public void delete(UserId user, LocalDate date) {
        if (steps.deleteByUserIdAndDate(user.value(), date) == 0) {
            throw new NotFoundException("There are no steps on this day.");
        }
    }

    /** Days before it keep the goal they had. */
    @Transactional
    public void setGoal(UserId user, StepGoal goal) {
        goals.deleteByUserIdAndStartsOnAfter(user.value(), goal.startsOn());
        goals.save(user.value(), goal.startsOn(), goal.steps());
    }
}
