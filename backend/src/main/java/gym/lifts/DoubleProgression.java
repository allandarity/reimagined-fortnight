package gym.lifts;

import gym.exercises.RepRange;
import gym.lifts.NextTarget.Reason;
import gym.log.LoggedSet;
import gym.shared.Median;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Works out the next target of a lift: a rep more at the same weight until the best set reaches the top of the rep range,
 * then more weight, and build up again. See docs/research.md for where the rules come from.
 */
final class DoubleProgression {

    private static final int SESSIONS_FOR_RANGE = 5;
    /** A set this far below the range is nearly there. Anything lower was a heavy set of its own. */
    private static final int NEAR_MISS_REPS = 2;
    /** One rep fewer than the set before happens to everyone. */
    private static final int FELL_BEHIND_REPS = 2;
    /** RPE 7 leaves three reps in the tank. */
    private static final double EASY_RPE = 7;
    /** This many in a row without a rep more, and the reps are stuck. */
    private static final int STUCK_SESSIONS = 3;
    /** Who stays at a weight this long has probably run out of heavier ones. */
    private static final int END_OF_STACK_SESSIONS = 10;
    // The American College of Sports Medicine advises steps of 2-10%
    private static final double SMALLEST_STEP = 1.02;
    private static final double LARGEST_STEP = 1.10;
    private static final int SESSIONS_FOR_USUAL = 3;
    /** Four times what an estimate normally varies by. */
    private static final double LIGHT_DAY = 0.90;
    /** After a longer break it is better to start from what was possible last time. */
    private static final int WEEKS_TO_LOOK_BACK = 6;

    /** The reps of one session at the working weight. */
    private record Reps(int best, int total) {

        private static Reps of(List<LoggedSet> sets) {
            return new Reps(sets.stream().mapToInt(LoggedSet::reps).max().orElse(0),
                    sets.stream().mapToInt(LoggedSet::reps).sum());
        }
    }

    private final List<Session> sessions;
    private final RepRange range;
    private final boolean customRange;
    /** The session to build on, with the weight that counts in it and the sets at that weight. */
    private final Session base;
    private final double weightKg;
    private final List<LoggedSet> sets;
    private final LoggedSet best;
    /** The sessions in a row at that weight, up to this one. */
    private final List<Reps> soFar;

    private DoubleProgression(List<Session> sessions, Session base, @Nullable RepRange customRange) {
        this.sessions = sessions;
        this.base = base;
        this.customRange = customRange != null;
        this.range = customRange != null ? customRange : typicalRange(sessions);
        this.weightKg = workingWeight(base);
        this.sets = setsAt(weightKg, base);
        this.best = sets.stream().max(Comparator.comparing(LoggedSet::reps)).orElseThrow();
        this.soFar = sessionsInARow();
    }

    /** @return null when the last session had no weighted sets */
    static @Nullable NextTarget nextTarget(List<Session> sessions, @Nullable RepRange customRange) {
        Session base = toBuildOn(sessions);
        return base.straightSets().isEmpty() ? null : new DoubleProgression(sessions, base, customRange).next();
    }

    private NextTarget next() {
        double heavier = heavierWeight();
        Reason reason = reason(heavier);
        double next = switch (reason) {
            case TOO_HEAVY -> lighterWeight();
            case TOP_OF_RANGE, FELT_EASY, STUCK -> heavier;
            case END_OF_STACK, REP_LEFT, BUILD_REPS -> weightKg;
        };
        return new NextTarget(reason, next, next == weightKg ? oneRepMore() : matchingReps(next), range, customRange,
                base.date(), base != sessions.getLast(), sets, soFar.stream().map(Reps::best).toList());
    }

    private Reason reason(double heavier) {
        if (best.reps() < range.min() - NEAR_MISS_REPS) {
            return Reason.TOO_HEAVY;
        }
        Reason forMore = best.reps() >= range.max() ? Reason.TOP_OF_RANGE
                : feltEasy() ? Reason.FELT_EASY
                : isStuck() ? Reason.STUCK : null;
        if (forMore != null && isAtEndOfStack()) {
            return Reason.END_OF_STACK;
        }
        // From 10 to 12.5 kg is a quarter more. Then it is better to go past the top of the range first
        if (forMore != null && OneRepMax.matchingReps(best, heavier) >= range.min() - NEAR_MISS_REPS) {
            return forMore;
        }
        Integer spare = SpareReps.in(sets, 0);
        return spare != null && spare > 0 && setWithMostRoom() == 0 ? Reason.REP_LEFT : Reason.BUILD_REPS;
    }

    private boolean feltEasy() {
        Double rpe = Session.averageRpe(sets.stream());
        return rpe != null && rpe <= EASY_RPE && sets.stream().allMatch(set -> set.reps() >= range.min());
    }

    /** In total as well as in the best set, because a rep more on the second set is progress too. */
    private boolean isStuck() {
        int start = soFar.size() - STUCK_SESSIONS;
        if (start < 1) {
            return false;
        }
        List<Reps> before = soFar.subList(0, start);
        return soFar.stream().skip(start).allMatch(last -> before.stream().anyMatch(reps -> reps.best >= last.best)
                && before.stream().anyMatch(reps -> reps.total >= last.total));
    }

    /** It was time for more weight before, and yet they stayed at the heaviest they ever used. */
    private boolean isAtEndOfStack() {
        boolean wasTimeForMore = isStuck()
                || soFar.stream().limit(soFar.size() - 1).anyMatch(reps -> reps.best >= range.max());
        return soFar.size() >= END_OF_STACK_SESSIONS && wasTimeForMore
                && weightsUsed().noneMatch(used -> used > weightKg);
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
        List<Integer> reps = sessions.stream().skip(Math.max(0, sessions.size() - SESSIONS_FOR_RANGE))
                .flatMap(session -> session.straightSets().stream()).map(LoggedSet::reps).toList();
        return RepRange.around(Median.of(reps));
    }

    /**
     * The heaviest weight that was lifted for about the right reps. A heavy single says little about sets of ten, and
     * neither does a light set at the end that went far beyond.
     */
    private double workingWeight(Session session) {
        List<LoggedSet> straight = session.straightSets();
        List<LoggedSet> nearlyThere = straight.stream()
                .filter(set -> set.reps() >= range.min() - NEAR_MISS_REPS).toList();
        return (nearlyThere.isEmpty() ? straight : nearlyThere).stream().mapToDouble(LoggedSet::weightKg).max()
                .orElseThrow();
    }

    private static List<LoggedSet> setsAt(double weightKg, Session session) {
        return session.straightSets().stream().filter(set -> set.weightKg() == weightKg).toList();
    }

    private List<Reps> sessionsInARow() {
        List<Reps> newestFirst = new ArrayList<>();
        LocalDate next = base.date();
        for (Session session : sessions.subList(0, sessions.lastIndexOf(base) + 1).reversed()) {
            if (session.straightSets().isEmpty() || workingWeight(session) != weightKg
                    || session.date().isBefore(next.minusWeeks(WEEKS_TO_LOOK_BACK))) {
                break;
            }
            newestFirst.add(Reps.of(setsAt(weightKg, session)));
            next = session.date();
        }
        return newestFirst.reversed();
    }

    /** On one set only, as one more on every set is rarely possible. */
    private List<Integer> oneRepMore() {
        int raised = setWithMostRoom();
        // What a later set did tired, the first one can do fresh
        int least = raised == 0 ? best.reps() : 0;
        List<Integer> reps = new ArrayList<>(sets.stream().map(LoggedSet::reps).toList());
        reps.set(raised, Math.max(least, reps.get(raised) + 1));
        return reps;
    }

    /** The one that fell furthest behind the set before it, or the first when they all kept up. */
    private int setWithMostRoom() {
        int furthest = 0;
        int most = FELL_BEHIND_REPS - 1;
        for (int i = 1; i < sets.size(); i++) {
            int behind = sets.get(i - 1).reps() - sets.get(i).reps();
            if (behind > most) {
                furthest = i;
                most = behind;
            }
        }
        return furthest;
    }

    /** What the sets are worth at another weight. Later sets may end up a little below the range. */
    private List<Integer> matchingReps(double otherWeightKg) {
        int fewest = Math.max(1, range.min() - NEAR_MISS_REPS);
        return sets.stream().map(set -> Math.clamp(OneRepMax.matchingReps(set, otherWeightKg), fewest, range.max()))
                .toList();
    }

    // Machines have odd stacks, so a weight that was used before is better than a computed one that may not exist

    private double heavierWeight() {
        return weightsUsed()
                .filter(used -> used >= weightKg * SMALLEST_STEP && used <= weightKg * LARGEST_STEP)
                .min(Comparator.naturalOrder())
                .orElseGet(() -> {
                    double plate = smallestPlate(weightKg);
                    double stepped = Math.floor(weightKg * 1.05 / plate) * plate;
                    return stepped > weightKg ? stepped : (Math.floor(weightKg / plate) + 1) * plate;
                });
    }

    /** The heaviest one at which the best set would get into the range. */
    private double lighterWeight() {
        double most = OneRepMax.weightFor(range.min(), best);
        return weightsUsed()
                .filter(used -> used <= most && used * LARGEST_STEP >= most)
                .max(Comparator.naturalOrder())
                .orElseGet(() -> Math.max(1, Math.floor(most / smallestPlate(most))) * smallestPlate(most));
    }

    private Stream<Double> weightsUsed() {
        return sessions.stream().flatMap(Session::weightedSets).map(LoggedSet::weightKg).filter(Objects::nonNull);
    }

    private static double smallestPlate(double weightKg) {
        return weightKg < 20 ? 1.25 : 2.5;
    }
}
