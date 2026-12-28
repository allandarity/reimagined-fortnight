package gym.lifts;

import gym.exercises.RepRange;
import gym.log.LoggedSet;
import java.time.LocalDate;
import java.util.List;

/**
 * What to aim for next time, and why. {@link DoubleProgression} works it out.
 *
 * @param reps one number per set
 * @param basedOn the day of the session this builds on
 * @param skippedLightDay whether that is an earlier session, because the last one was unusually light
 * @param lastSets the sets of that session this builds on
 * @param repsSoFar the best set of each session in a row at the weight of those sets, oldest first
 */
public record NextTarget(Reason reason, double weightKg, List<Integer> reps, RepRange range, boolean customRange,
                         LocalDate basedOn, boolean skippedLightDay, List<LoggedSet> lastSets, List<Integer> repsSoFar) {

    public enum Reason {
        /** Every set fell well short of the range, so go lighter. */
        TOO_HEAVY,
        /** The best set reached the top of the range, so go heavier. */
        TOP_OF_RANGE,
        /** There were three or more reps left, so go heavier. */
        FELT_EASY,
        /** The reps stopped going up at this weight, so go heavier with fewer of them. */
        STUCK,
        /** It is time for more weight, but there probably is none. */
        END_OF_STACK,
        /** The next set got as many reps as the first, so the first had one left. */
        REP_LEFT,
        /** One rep more at the same weight. */
        BUILD_REPS
    }
}
