package gym.shared;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.stream.LongStream;

/** A training week, from Monday to Sunday. */
public record Week(LocalDate start) implements Comparable<Week> {

    public static Week of(LocalDate day) {
        return new Week(day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)));
    }

    public LocalDate end() {
        return start.plusDays(6);
    }

    public Week minus(long weeks) {
        return new Week(start.minusWeeks(weeks));
    }

    public Week previous() {
        return minus(1);
    }

    public Week next() {
        return minus(-1);
    }

    /** This week and the ones up to and including the other, in order. Empty when the other is earlier. */
    public List<Week> through(Week last) {
        return LongStream.rangeClosed(0, ChronoUnit.WEEKS.between(start, last.start))
                .mapToObj(weeks -> new Week(start.plusWeeks(weeks))).toList();
    }

    @Override
    public int compareTo(Week other) {
        return start.compareTo(other.start);
    }
}
