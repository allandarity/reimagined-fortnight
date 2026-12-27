package gym.lifts;

import gym.log.LoggedSet;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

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
        List<LoggedSet> earlier = new ArrayList<>();
        for (Session session : sessions) {
            List<LoggedSet> sets = session.weightedSets().toList();
            if (!earlier.isEmpty() && !sets.isEmpty()) {
                addRecords(records, session, sets, earlier);
            }
            earlier.addAll(sets);
        }
        return List.copyOf(records);
    }

    private static void addRecords(List<PersonalRecord> records, Session session, List<LoggedSet> sets,
                                   List<LoggedSet> earlier) {
        double heaviestBefore = earlier.stream().mapToDouble(LoggedSet::weightKg).max().orElseThrow();
        LoggedSet top = session.topSet();
        if (top.weightKg() > heaviestBefore) {
            records.add(record(Kind.HEAVIEST_WEIGHT, session, top, top.weightKg(), heaviestBefore));
        }

        LoggedSet strongest = strongest(sets);
        LoggedSet strongestBefore = strongest(earlier);
        if (strongest != null && strongestBefore != null
                && OneRepMax.of(strongest) > OneRepMax.of(strongestBefore) + 0.001) {
            records.add(record(Kind.BEST_E1RM, session, strongest, OneRepMax.of(strongest),
                    OneRepMax.of(strongestBefore)));
        }

        // Heavier than ever is already a record of its own, so this looks at weights lifted before. One per session.
        sets.stream().filter(set -> set.weightKg() <= heaviestBefore)
                .filter(set -> set.reps() > mostRepsAtOrAbove(set.weightKg(), earlier))
                .max((a, b) -> Double.compare(a.volumeKg(), b.volumeKg()))
                .ifPresent(set -> records.add(record(Kind.MOST_REPS, session, set, set.reps(),
                        (double) mostRepsAtOrAbove(set.weightKg(), earlier))));
    }

    private static int mostRepsAtOrAbove(double weightKg, List<LoggedSet> sets) {
        return sets.stream().filter(set -> set.weightKg() >= weightKg).mapToInt(LoggedSet::reps).max().orElse(0);
    }

    private static LoggedSet strongest(List<LoggedSet> sets) {
        return sets.stream().filter(set -> OneRepMax.of(set) != null)
                .max(Comparator.comparing(OneRepMax::of)).orElse(null);
    }

    private static PersonalRecord record(Kind kind, Session session, LoggedSet set, double value, Double previous) {
        return new PersonalRecord(kind, session.workoutId(), session.date(), set, value, previous);
    }
}
