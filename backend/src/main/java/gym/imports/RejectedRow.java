package gym.imports;

/** @param line counted from 1, which is the header */
public record RejectedRow(int line, String reason) {
}
