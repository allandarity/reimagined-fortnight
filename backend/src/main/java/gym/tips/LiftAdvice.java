package gym.tips;

import gym.exercises.MuscleGroup;
import gym.exercises.RepRange;
import gym.lifts.LiftVolume;
import gym.lifts.Session;
import gym.lifts.SpareReps;
import gym.log.LoggedSet;
import gym.muscles.MuscleSets;
import gym.shared.Median;
import java.util.List;

/**
 * What to try with a lift that stopped going up, and the facts it was picked by. One thing at a time, because changing
 * everything at once teaches nothing about what worked.
 *
 * @param daysBetween the median of the last few times
 * @param allOut the sets logged at RPE 10 of the last few times
 * @param volume of the lift, now against before
 * @param drop how the reps hold up from the first set to the second, null when that can't be told
 * @param muscleSets sets a week for its main muscle, over the last four weeks
 * @param otherReps a rep range to do for a few weeks instead of the usual one
 */
public record LiftAdvice(Action action, int daysBetween, SpareReps.Count allOut, LiftVolume volume, RepDrop drop,
                         double muscleSets, RepRange otherReps) {

    /** In the order they are considered. What costs nothing to try comes before what takes more work. */
    public enum Action {
        TRAIN_MORE_OFTEN,
        PUSH_FIRST_SET,
        RESTORE_VOLUME,
        HOLD_VOLUME,
        ADD_SETS,
        REST_LONGER,
        CHANGE_REPS
    }

    /** Medians over the last few times that the first two sets had the same weight. */
    public record RepDrop(int firstSet, int secondSet) {

        private static final int TIMES_TO_TELL = 3;

        static RepDrop in(List<Session> sessions) {
            List<List<LoggedSet>> pairs = sessions.stream().map(Session::straightSets)
                    .filter(sets -> sets.size() > 1 && sets.get(0).weightKg().equals(sets.get(1).weightKg())).toList();
            return pairs.size() < TIMES_TO_TELL ? null : new RepDrop(medianReps(pairs, 0), medianReps(pairs, 1));
        }

        private static int medianReps(List<List<LoggedSet>> pairs, int set) {
            return (int) Math.round(Median.of(pairs.stream().map(sets -> sets.get(set).reps()).toList()));
        }

        boolean isSteep() {
            return secondSet <= firstSet * STEEP_DROP;
        }
    }

    /** Well over once a week, so that a busy week doesn't count as rare. */
    private static final int RARELY_DAYS = 11;
    private static final int SETS_TO_TELL = 3;
    private static final double OFTEN_SPARE = 0.5;
    /** Either way. Less than this comes and goes with a busy week. */
    private static final double OTHER_VOLUME_PERCENT = 15;
    private static final double STEEP_DROP = 0.75;
    private static final RepRange HEAVIER = new RepRange(5, 8);
    private static final RepRange LIGHTER = new RepRange(8, 12);

    static LiftAdvice pick(int daysBetween, SpareReps.Count allOut, LiftVolume volume, RepDrop drop, MuscleGroup muscle,
                           double muscleSets, RepRange usualReps) {
        double volumeChange = volume.changePercent() == null ? 0 : volume.changePercent();
        Action action;
        if (daysBetween >= RARELY_DAYS) {
            action = Action.TRAIN_MORE_OFTEN;
        } else if (allOut.tested() >= SETS_TO_TELL && allOut.spare() >= allOut.tested() * OFTEN_SPARE) {
            action = Action.PUSH_FIRST_SET;
        } else if (volumeChange <= -OTHER_VOLUME_PERCENT) {
            action = Action.RESTORE_VOLUME;
        } else if (volumeChange >= OTHER_VOLUME_PERCENT) {
            action = Action.HOLD_VOLUME;
        } else if (muscle.hasTarget() && muscleSets < MuscleSets.TARGET_MIN) {
            action = Action.ADD_SETS;
        } else if (drop != null && drop.isSteep()) {
            action = Action.REST_LONGER;
        } else {
            action = Action.CHANGE_REPS;
        }
        return new LiftAdvice(action, daysBetween, allOut, volume, drop, muscleSets,
                usualReps.min() >= LIGHTER.min() ? HEAVIER : LIGHTER);
    }
}
