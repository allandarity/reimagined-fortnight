package gym.domain;

import java.io.InputStream;
import java.util.List;

public interface ExportParser {

    /** @throws InvalidRequestException when the file as a whole is not an export */
    ParsedExport parse(InputStream file);

    /** @param rowsRead including the rejected ones, without the header */
    record ParsedExport(List<Workout> workouts, int rowsRead, List<RejectedRow> rejectedRows) {
    }

    /** @param line counted from 1, which is the header */
    record RejectedRow(int line, String reason) {
    }
}
