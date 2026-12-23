package gym.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Someone's progress photos next to what they weighed at the time.
 *
 * @param entries oldest first
 * @param dueOn   from when it is time for new ones, or null before the first
 */
public record PhotoDiary(List<Entry> entries, LocalDate dueOn) {

    /**
     * @param weightKg     the weigh-in of that day, null without one
     * @param weekWeightKg the mean of that week, which says more because a single day swings with food and water
     */
    public record Entry(ProgressPhoto photo, Double weightKg, Double weekWeightKg) {
    }

    /** Training is planned and looked back on by the week, so photos follow the same rhythm. */
    private static final int DAYS_BETWEEN = 7;

    /** @param photos oldest first */
    public static PhotoDiary of(List<ProgressPhoto> photos, List<BodyWeight> weights) {
        Map<LocalDate, Double> byDay = weights.stream()
                .collect(Collectors.toMap(BodyWeight::date, BodyWeight::weightKg));
        Map<Week, Double> byWeek = weights.stream().collect(Collectors.groupingBy(
                weight -> Week.of(weight.date()), Collectors.averagingDouble(BodyWeight::weightKg)));
        List<Entry> entries = photos.stream().map(photo -> new Entry(photo, byDay.get(photo.takenOn()),
                byWeek.get(Week.of(photo.takenOn())))).toList();
        return new PhotoDiary(entries, photos.isEmpty() ? null : photos.getLast().takenOn().plusDays(DAYS_BETWEEN));
    }
}
