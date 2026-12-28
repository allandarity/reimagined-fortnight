package gym.photos;

import gym.bodyweight.BodyWeight;
import gym.shared.Week;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Someone's progress photos next to what they weighed at the time.
 *
 * @param entries  oldest first
 * @param photoDay the day of the week they picked for it, or null when any day will do
 * @param dueOn    from when it is time for new ones, or null before the first
 */
public record PhotoDiary(List<Entry> entries, @Nullable DayOfWeek photoDay, @Nullable LocalDate dueOn) {

    /**
     * @param weightKg     the weigh-in of that day, null without one
     * @param weekWeightKg the mean of that week, which says more because a single day swings with food and water
     */
    public record Entry(ProgressPhoto photo, @Nullable Double weightKg, @Nullable Double weekWeightKg) {
    }

    /** Training is planned and looked back on by the week, so photos follow the same rhythm. */
    private static final int DAYS_BETWEEN = 7;

    /**
     * @param photos   oldest first
     * @param photoDay null when any day will do
     */
    public static PhotoDiary of(List<ProgressPhoto> photos, List<BodyWeight> weights, @Nullable DayOfWeek photoDay) {
        Map<LocalDate, Double> byDay = weights.stream()
                .collect(Collectors.toMap(BodyWeight::date, BodyWeight::weightKg));
        Map<Week, Double> byWeek = weights.stream().collect(Collectors.groupingBy(
                weight -> Week.of(weight.date()), Collectors.averagingDouble(BodyWeight::weightKg)));
        List<Entry> entries = photos.stream().map(photo -> new Entry(photo, byDay.get(photo.takenOn()),
                byWeek.get(Week.of(photo.takenOn())))).toList();
        return new PhotoDiary(entries, photoDay, photos.isEmpty() ? null : due(photos.getLast().takenOn(), photoDay));
    }

    /**
     * The photo day closest to a week later. So photos that were a day early or late are followed by the next photo day, and not by
     * one tomorrow or only the week after.
     */
    private static LocalDate due(LocalDate last, @Nullable DayOfWeek photoDay) {
        LocalDate weekLater = last.plusDays(DAYS_BETWEEN);
        return photoDay == null ? weekLater : weekLater.minusDays(3).with(TemporalAdjusters.nextOrSame(photoDay));
    }
}
