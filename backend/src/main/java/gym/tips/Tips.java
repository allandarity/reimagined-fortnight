package gym.tips;

import gym.exercises.Exercise;
import gym.exercises.MuscleGroup;
import gym.lifts.Lift;
import gym.lifts.Lifts;
import gym.lifts.NextTarget;
import gym.lifts.Progress;
import gym.lifts.Session;
import gym.lifts.SpareReps;
import gym.lifts.Trend;
import gym.muscles.MuscleSets;
import gym.shared.Latest;
import gym.shared.Lazy;
import gym.shared.Median;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** What to try with the lifts that are stuck. */
public final class Tips {

    private static final int SESSIONS_FOR_ADVICE = 6;
    /** As many sessions without a best before a lift that holds counts as stuck. */
    private static final int STUCK_SESSIONS = 6;

    private final Lifts lifts;
    private final MuscleSets muscles;
    private final Lazy<Map<Lift, LiftAdvice>> advice;

    public Tips(Lifts lifts, MuscleSets muscles) {
        this.lifts = lifts;
        this.muscles = muscles;
        this.advice = Lazy.of(this::adviseOnStuckLifts);
    }

    /** Null when the lift isn't stuck, or was not trained lately. */
    public LiftAdvice about(Lift lift) {
        return advice.get().get(lift);
    }

    /** Exercises that just got more sets, and need time before they get even more. */
    public Set<Exercise> held() {
        return advice.get().entrySet().stream()
                .filter(entry -> entry.getValue().action() == LiftAdvice.Action.HOLD_VOLUME)
                .map(entry -> entry.getKey().exercise()).collect(Collectors.toSet());
    }

    private Map<Lift, LiftAdvice> adviseOnStuckLifts() {
        Map<Lift, LiftAdvice> all = new HashMap<>();
        lifts.current().stream().filter(lift -> isStuck(lift.progress()) && lift.nextTarget() != null)
                .forEach(lift -> all.put(lift, adviseOn(lift, lift.nextTarget())));
        return all;
    }

    private static boolean isStuck(Progress progress) {
        return progress.trend() == Trend.SLIPPING
                || progress.trend() == Trend.HOLDING && progress.sessionsSinceBest() >= STUCK_SESSIONS;
    }

    private LiftAdvice adviseOn(Lift lift, NextTarget target) {
        List<Session> recent = Latest.of(lift.sessions(), SESSIONS_FOR_ADVICE);
        List<Long> gaps = IntStream.range(1, recent.size())
                .mapToObj(i -> ChronoUnit.DAYS.between(recent.get(i - 1).date(), recent.get(i).date())).toList();
        MuscleGroup muscle = lift.exercise().muscles().primary();
        return LiftAdvice.pick((int) Math.round(Median.of(gaps)), SpareReps.Count.of(recent), lifts.volume(lift),
                LiftAdvice.RepDrop.in(recent), muscle, muscles.recently(muscle), target.range());
    }
}
