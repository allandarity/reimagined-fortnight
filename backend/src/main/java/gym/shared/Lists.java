package gym.shared;

import java.util.List;

public final class Lists {

    private Lists() {
    }

    /** The end of a list, or all of it when it isn't that long. */
    public static <T> List<T> last(List<T> values, int count) {
        return values.subList(Math.max(0, values.size() - count), values.size());
    }
}
