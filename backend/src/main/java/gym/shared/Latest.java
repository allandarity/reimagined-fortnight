package gym.shared;

import java.util.List;

/** The last few of something in order of time, such as sessions. Java only has getLast(), for one. */
public final class Latest {

    private Latest() {
    }

    /** All of them when there aren't that many. */
    public static <T> List<T> of(List<T> values, int count) {
        return values.subList(Math.max(0, values.size() - count), values.size());
    }
}
