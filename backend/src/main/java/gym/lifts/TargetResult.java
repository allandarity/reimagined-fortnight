package gym.lifts;

import gym.log.LoggedSet;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;

/**
 * The target someone had before a workout, held against what they did in it. Worked out with the rules of today, so for an
 * older workout it can differ from what was on screen back then.
 */
public record TargetResult(NextTarget target, Outcome outcome) {

    public enum Outcome {
        /** Every set of the target was done, at that weight or more. */
        MET,
        /** The weight was lifted, for fewer reps or sets. */
        PARTLY,
        /** Every set was lighter than the target. */
        LIGHTER
    }

    static TargetResult of(NextTarget target, Session session) {
        return new TargetResult(target, outcome(target, session));
    }

    /** In any order: who does the hard set last has done it as well. */
    private static Outcome outcome(NextTarget target, Session session) {
        List<Integer> done = session.weightedSets().filter(set -> set.weightKg() >= target.weightKg())
                .map(LoggedSet::reps).sorted(Comparator.reverseOrder()).toList();
        List<Integer> asked = target.reps().stream().sorted(Comparator.reverseOrder()).toList();
        if (done.isEmpty()) {
            return Outcome.LIGHTER;
        }
        boolean met = done.size() >= asked.size()
                && IntStream.range(0, asked.size()).allMatch(i -> done.get(i) >= asked.get(i));
        return met ? Outcome.MET : Outcome.PARTLY;
    }
}
