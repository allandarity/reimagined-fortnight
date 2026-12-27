package gym.lifts;

import gym.exercises.RepRange;
import gym.log.LoggedSet;
import gym.shared.Median;
import java.time.LocalDate;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * What to aim for next time, by double progression: add reps at the same weight until every set reaches the top of the
 * rep range, then add weight and build up again.
 *
 * @param reps one number per set
 * @param basedOn the day of the session this builds on
 * @param skippedLightDay whether that is an earlier session, because the last one was unusually light
 * @param lastSets the sets of that session this builds on
 */
public record NextTarget(Reason reason, double weightKg, List<Integer> reps, RepRange range, boolean customRange,
                         LocalDate basedOn, boolean skippedLightDay, List<LoggedSet> lastSets) {

    public enum Reason {
        TOP_OF_RANGE,
        FELT_EASY,
        BUILD_REPS,
        TOO_HEAVY
    }

    private static final int SESSIONS_FOR_RANGE = 5;
    /** A set this far below the range is nearly there. Anything lower was a heavy set of its own. */
    private static final int NEAR_MISS_REPS = 2;
    /** RPE 7 leaves three reps in the tank. */
    private static final double EASY_RPE = 7;
    // The American College of Sports Medicine advises steps of 2-10%
    private static final double SMALLEST_STEP = 1.02;
    private static final double LARGEST_STEP = 1.10;
    private static final int SESSIONS_FOR_USUAL = 3;
    /** Four times what an estimate normally varies by. */
    private static final double LIGHT_DAY = 0.90;
    /** After a longer break it is better to start from what was possible last time. */
    private static final int WEEKS_TO_LOOK_BACK = 6;

    /** @return null when the last session had no weighted sets */
    static NextTarget after(List<Session> sessions, RepRange customRange) {
        Session base = toBuildOn(sessions);
        List<LoggedSet> last = base.straightSets();
        if (last.isEmpty()) {
            return null;
        }
        RepRange range = customRange != null ? customRange : typicalRange(sessions);
        Builder target = (reason, weight, reps, sets) -> new NextTarget(reason, weight, reps, range, customRange != null,
                base.date(), base != sessions.getLast(), sets);

        // Build on the heaviest weight that was lifted for about the right reps: a heavy single says little about sets of
        // ten, and neither does a light set at the end that went far beyond
        double heaviest = last.stream().mapToDouble(LoggedSet::weightKg).max().orElseThrow();
        Double workingWeight = last.stream().filter(set -> set.reps() >= range.min() - NEAR_MISS_REPS)
                .map(LoggedSet::weightKg)
                .max(Comparator.naturalOrder()).orElse(null);
        if (workingWeight == null) {
            List<LoggedSet> sets = setsAt(heaviest, last);
            return target.of(Reason.TOO_HEAVY, heaviest, Collections.nCopies(sets.size(), range.min()), sets);
        }

        List<LoggedSet> sets = setsAt(workingWeight, last);
        boolean topOfRange = sets.stream().allMatch(set -> set.reps() >= range.max());
        Double rpe = Session.averageRpe(sets.stream());
        boolean easy = rpe != null && rpe <= EASY_RPE && sets.stream().allMatch(set -> set.reps() >= range.min());
        if (topOfRange || easy) {
            // Going back to the bottom of the range would often be a step down, and would show as one the week after
            double weight = nextWeight(workingWeight, sessions);
            List<Integer> reps = sets.stream().map(set -> range.nearest(OneRepMax.matchingReps(set, weight))).toList();
            return target.of(topOfRange ? Reason.TOP_OF_RANGE : Reason.FELT_EASY, weight, reps, sets);
        }
        return target.of(Reason.BUILD_REPS, workingWeight, oneMoreRep(sets, range), sets);
    }

    private interface Builder {
        NextTarget of(Reason reason, double weightKg, List<Integer> reps, List<LoggedSet> sets);
    }

    /**
     * The last session, unless that was a light day. One easy workout shouldn't set a lift back, but a second one in a
     * row is the new normal, because by then the median has followed.
     */
    private static Session toBuildOn(List<Session> sessions) {
        Session last = sessions.getLast();
        List<Session> newestFirst = sessions.reversed().stream().filter(session -> session.e1rmKg() != null).toList();
        if (last.e1rmKg() == null || newestFirst.size() < SESSIONS_FOR_USUAL) {
            return last;
        }
        double usual = Median.of(newestFirst.stream().limit(SESSIONS_FOR_USUAL).map(Session::e1rmKg).toList());
        return newestFirst.stream()
                .filter(session -> session.e1rmKg() >= usual * LIGHT_DAY)
                .findFirst()
                .filter(session -> !session.date().isBefore(last.date().minusWeeks(WEEKS_TO_LOOK_BACK)))
                .orElse(last);
    }

    private static RepRange typicalRange(List<Session> sessions) {
        List<Integer> reps = recent(sessions).flatMap(session -> session.straightSets().stream())
                .map(LoggedSet::reps).toList();
        return RepRange.around(Median.of(reps));
    }

    private static Stream<Session> recent(List<Session> sessions) {
        return sessions.stream().skip(Math.max(0, sessions.size() - SESSIONS_FOR_RANGE));
    }

    private static List<LoggedSet> setsAt(double weightKg, List<LoggedSet> sets) {
        return sets.stream().filter(set -> set.weightKg() == weightKg).toList();
    }

    /** One rep on every set that isn't at the top yet. */
    private static List<Integer> oneMoreRep(List<LoggedSet> sets, RepRange range) {
        return sets.stream().map(set -> set.reps() >= range.max() ? set.reps() : set.reps() + 1).toList();
    }

    /** Machines have odd stacks, so prefer a weight that was used before over a computed one that may not exist. */
    private static double nextWeight(double weightKg, List<Session> sessions) {
        return sessions.stream().flatMap(Session::weightedSets).map(LoggedSet::weightKg).filter(Objects::nonNull)
                .filter(used -> used >= weightKg * SMALLEST_STEP && used <= weightKg * LARGEST_STEP)
                .min(Comparator.naturalOrder())
                .orElseGet(() -> roundedStep(weightKg));
    }

    private static double roundedStep(double weightKg) {
        double plate = weightKg < 20 ? 1.25 : 2.5;
        double stepped = Math.floor(weightKg * 1.05 / plate) * plate;
        return stepped > weightKg ? stepped : (Math.floor(weightKg / plate) + 1) * plate;
    }
}
