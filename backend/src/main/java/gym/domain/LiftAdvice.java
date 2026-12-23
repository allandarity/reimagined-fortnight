package gym.domain;

/**
 * What to try with a lift that stopped going up, and the facts it was picked by. One thing at a time, because changing
 * everything at once teaches nothing about what worked.
 *
 * @param daysBetween the median of the last few times
 * @param position where in the workout it usually comes, counting from 1
 * @param averageRpe of the last few times, null when nobody logged it
 * @param muscleSets sets a week for its main muscle, over the last four weeks
 * @param otherReps a rep range to do for a few weeks instead of the usual one
 */
public record LiftAdvice(Action action, int daysBetween, int position, Double averageRpe, double muscleSets,
                         RepRange otherReps) {

    /** In the order they are considered, the best supported by research first. See docs/research.md. */
    public enum Action {
        TRAIN_MORE_OFTEN,
        ADD_SETS,
        DO_EARLIER,
        LEAVE_A_REP,
        CHANGE_REPS
    }

    /** Well over once a week, so that a busy week doesn't count as rare. */
    private static final int RARELY_DAYS = 11;
    private static final int LATE_POSITION = 5;
    private static final double ALWAYS_ALL_OUT_RPE = 9.5;
    private static final RepRange HEAVIER = new RepRange(5, 8);
    private static final RepRange LIGHTER = new RepRange(8, 12);

    static LiftAdvice pick(int daysBetween, int position, Double averageRpe, MuscleGroup muscle, double muscleSets,
                           RepRange usualReps) {
        Action action;
        if (daysBetween >= RARELY_DAYS) {
            action = Action.TRAIN_MORE_OFTEN;
        } else if (muscle.hasTarget() && muscleSets < WeekReport.TARGET_SETS_MIN) {
            action = Action.ADD_SETS;
        } else if (position >= LATE_POSITION) {
            action = Action.DO_EARLIER;
        } else if (averageRpe != null && averageRpe >= ALWAYS_ALL_OUT_RPE) {
            action = Action.LEAVE_A_REP;
        } else {
            action = Action.CHANGE_REPS;
        }
        return new LiftAdvice(action, daysBetween, position, averageRpe, muscleSets,
                usualReps.min() >= LIGHTER.min() ? HEAVIER : LIGHTER);
    }
}
