package gym.lifts;

import gym.log.LoggedSet;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.TreeMap;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** @param value kilograms, or reps for {@link Kind#MOST_REPS} */
public record PersonalRecord(Kind kind, UUID workoutId, LocalDate date, LoggedSet set, double value,
                             Double previousValue) {

    public enum Kind {
        HEAVIEST_WEIGHT,
        BEST_E1RM,
        /** More reps than ever before at this weight or anything heavier. */
        MOST_REPS
    }

    /**
     * Walks through the sessions in order and notes every time a best was beaten. The first session only sets the bar,
     * otherwise everything would be a record on day one.
     */
    static List<PersonalRecord> in(List<Session> sessions) {
        List<PersonalRecord> records = new ArrayList<>();
        // The bests so far. Going through all earlier sets for every session would take ever longer as a log grows
        TreeMap<Double, Integer> mostReps = new TreeMap<>();
        Double e1rmKg = null;
        for (Session session : sessions) {
            List<LoggedSet> sets = session.weightedSets().toList();
            if (!mostReps.isEmpty() && !sets.isEmpty()) {
                addRecords(records, session, sets, mostReps, e1rmKg);
            }
            sets.forEach(set -> mostReps.merge(set.weightKg(), set.reps(), Math::max));
            Double now = session.e1rmKg();
            if (now != null && (e1rmKg == null || now > e1rmKg)) {
                e1rmKg = now;
            }
        }
        return List.copyOf(records);
    }

    /**
     * @param mostRepsBefore by weight
     * @param e1rmBefore null when no set allowed an estimate yet
     */
    private static void addRecords(List<PersonalRecord> records, Session session, List<LoggedSet> sets,
                                   TreeMap<Double, Integer> mostRepsBefore, @Nullable Double e1rmBefore) {
        double heaviestBefore = mostRepsBefore.lastKey();
        LoggedSet top = session.topSet();
        if (top.weightKg() > heaviestBefore) {
            records.add(record(Kind.HEAVIEST_WEIGHT, session, top, top.weightKg(), heaviestBefore));
        }

        LoggedSet strongest = strongest(sets);
        if (strongest != null && e1rmBefore != null && OneRepMax.of(strongest) > e1rmBefore + 0.001) {
            records.add(record(Kind.BEST_E1RM, session, strongest, OneRepMax.of(strongest), e1rmBefore));
        }

        // Heavier than ever is already a record of its own, so this looks at weights lifted before. One per session.
        sets.stream().filter(set -> set.weightKg() <= heaviestBefore)
                .filter(set -> set.reps() > mostRepsAtOrAbove(set.weightKg(), mostRepsBefore))
                .max((a, b) -> Double.compare(a.volumeKg(), b.volumeKg()))
                .ifPresent(set -> records.add(record(Kind.MOST_REPS, session, set, set.reps(),
                        (double) mostRepsAtOrAbove(set.weightKg(), mostRepsBefore))));
    }

    private static int mostRepsAtOrAbove(double weightKg, TreeMap<Double, Integer> mostReps) {
        return Collections.max(mostReps.tailMap(weightKg).values());
    }

    private static @Nullable LoggedSet strongest(List<LoggedSet> sets) {
        return sets.stream().filter(set -> OneRepMax.of(set) != null)
                .max(Comparator.comparing(OneRepMax::of)).orElse(null);
    }

    private static PersonalRecord record(Kind kind, Session session, LoggedSet set, double value, Double previous) {
        return new PersonalRecord(kind, session.workoutId(), session.date(), set, value, previous);
    }
}
