package gym.lifts;

import gym.lifts.NextSet.Kind;
import gym.log.LoggedSet;
import gym.log.SetType;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Every set of an exercise for next time. A target is only about the heaviest sets, and many people do lighter ones or drop
 * sets after those. They stay as they were, because progress is judged on the heavy ones.
 */
final class NextSets {

    /** A drop set of longer ago says little about now. */
    private static final int WEEKS_TO_LOOK_BACK = 6;
    // What is left for a set after one that took everything. See docs/research.md
    private static final double AFTER_FAILURE = 0.8;
    private static final double AFTER_ALL_OUT = 0.9;

    private NextSets() {
    }

    /** @param from the logged set it goes by, which knows how hard it was */
    private record Draft(NextSet set, LoggedSet from) {
    }

    /**
     * @param sessions oldest first
     * @param target null for exercises without a weight
     * @param usual how many sets it normally is
     * @param sets how many it should be next time
     */
    static List<NextSet> of(List<Session> sessions, @Nullable NextTarget target, int usual, int sets) {
        List<Draft> next = target == null ? asLastTime(sessions.getLast(), usual) : withTarget(sessions, target, usual);
        while (next.size() > sets) {
            next.removeLast();
        }
        while (!next.isEmpty() && next.size() < sets) {
            addOne(next);
        }
        return next.stream().map(Draft::set).toList();
    }

    /** Cardio has no reps, so nothing to say. */
    private static List<Draft> asLastTime(Session last, int usual) {
        return new ArrayList<>(last.workingSets().stream().filter(set -> set.reps() != null).limit(usual)
                .map(set -> same(set, last)).toList());
    }

    private static List<Draft> withTarget(List<Session> sessions, NextTarget target, int usual) {
        int heavy = Math.min(usual, target.reps().size());
        int lighter = usual - heavy;
        Session base = sessions.reversed().stream().filter(session -> session.date().equals(target.basedOn()))
                .findFirst().orElseThrow();
        // Lighter sets get skipped now and then, so look a little further back for them
        Session example = Stream.concat(Stream.of(base), sessions.reversed().stream())
                .filter(session -> !session.date().isBefore(base.date().minusWeeks(WEEKS_TO_LOOK_BACK)))
                .filter(session -> session.workingSets().size() - heavySets(session, base, target).size() >= lighter)
                .findFirst().orElse(base);
        List<LoggedSet> heavySets = heavySets(example, base, target);
        List<Draft> next = new ArrayList<>();
        int targets = 0;
        for (LoggedSet set : example.workingSets()) {
            if (heavySets.contains(set)) {
                if (targets < heavy) {
                    next.add(target(target, targets++));
                }
            } else if (set.reps() != null && next.size() - targets < lighter) {
                next.add(same(set, example));
            }
        }
        for (; targets < heavy; targets++) {
            next.add(targets, target(target, targets));
        }
        return next;
    }

    /** The ones a target replaces. */
    private static List<LoggedSet> heavySets(Session session, Session base, NextTarget target) {
        if (session == base) {
            return target.lastSets();
        }
        List<LoggedSet> straight = session.straightSets();
        double heaviest = straight.stream().mapToDouble(LoggedSet::weightKg).max().orElse(0);
        return straight.stream().filter(set -> set.weightKg() == heaviest).toList();
    }

    private static Draft target(NextTarget target, int index) {
        return new Draft(new NextSet(Kind.TARGET, SetType.NORMAL, target.weightKg(), target.reps().get(index), null),
                target.lastSets().get(index));
    }

    private static Draft same(LoggedSet set, Session session) {
        return new Draft(new NextSet(Kind.SAME, set.type(), set.weightKg(), set.reps(), session.date()), set);
    }

    /** Before the drop sets, as those end an exercise. */
    private static void addOne(List<Draft> next) {
        int last = next.size() - 1;
        while (last > 0 && next.get(last).set().type() == SetType.DROPSET) {
            last--;
        }
        Draft like = next.get(last);
        next.add(last + 1, new Draft(new NextSet(Kind.EXTRA, SetType.NORMAL, like.set().weightKg(),
                repsAfter(like), null), like.from()));
    }

    /** Nobody gets as many reps again right after a set to failure. */
    private static int repsAfter(Draft draft) {
        int reps = draft.set().reps();
        LoggedSet from = draft.from();
        if (from.type() == SetType.FAILURE) {
            return Math.max(1, Math.min(reps - 1, (int) Math.round(reps * AFTER_FAILURE)));
        }
        boolean allOut = from.rpe() != null && from.rpe() >= SpareReps.ALL_OUT_RPE;
        return allOut ? Math.max(1, (int) Math.round(reps * AFTER_ALL_OUT)) : reps;
    }
}
