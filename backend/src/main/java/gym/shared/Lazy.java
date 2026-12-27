package gym.shared;

import java.util.function.Supplier;

/** Something that is worked out when it is first asked for, and then kept. For use within one request, not by several threads. */
public final class Lazy<T> {

    private Supplier<T> source;
    private T value;

    private Lazy(Supplier<T> source) {
        this.source = source;
    }

    public static <T> Lazy<T> of(Supplier<T> source) {
        return new Lazy<>(source);
    }

    public T get() {
        if (source != null) {
            value = source.get();
            source = null;
        }
        return value;
    }
}
