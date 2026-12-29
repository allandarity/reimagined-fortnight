package gym.imports;

import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.Workout;
import gym.shared.InvalidRequestException;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoField;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/** Reads the file from Hevy's "Export workouts": one row per set, repeating the workout on each of them. */
@Component
class HevyCsvParser {

    private static final CSVFormat FORMAT = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).get();
    /**
     * Hevy writes English month names whatever the language of the app. The year has exactly four digits, as a pattern
     * would also take years that the database can't store.
     */
    private static final DateTimeFormatter TIME = new DateTimeFormatterBuilder().appendPattern("d MMM ")
            .appendValue(ChronoField.YEAR_OF_ERA, 4).appendPattern(", HH:mm").toFormatter(Locale.ENGLISH);
    private static final Set<String> REQUIRED =
            Set.of("title", "start_time", "end_time", "exercise_title", "set_index", "set_type", "reps");
    private static final double KG_PER_POUND = 0.45359237;
    private static final double KM_PER_MILE = 1.609344;
    private static final char BYTE_ORDER_MARK = '\uFEFF';

    /** @throws InvalidRequestException when the file as a whole is not an export */
    ParsedExport parse(InputStream file) {
        try (Reader reader = withoutByteOrderMark(file); CSVParser csv = FORMAT.parse(reader)) {
            checkHeader(csv.getHeaderNames());
            return read(csv);
        } catch (IOException | UncheckedIOException | IllegalArgumentException e) {
            throw new InvalidRequestException("This file can't be read as CSV. Upload the file as Hevy exported it.");
        }
    }

    private static Reader withoutByteOrderMark(InputStream file) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(file, StandardCharsets.UTF_8));
        reader.mark(1);
        if (reader.read() != BYTE_ORDER_MARK) {
            reader.reset();
        }
        return reader;
    }

    private static void checkHeader(List<String> columns) {
        Set<String> missing = new TreeSet<>(REQUIRED);
        columns.forEach(missing::remove);
        if (!columns.contains("weight_kg") && !columns.contains("weight_lbs")) {
            missing.add("weight_kg");
        }
        if (!missing.isEmpty()) {
            throw new InvalidRequestException("This doesn't look like a Hevy workout export. Missing columns: "
                    + String.join(", ", missing) + ".");
        }
    }

    private static ParsedExport read(CSVParser csv) {
        Map<LocalDateTime, WorkoutRows> workouts = new LinkedHashMap<>();
        List<RejectedRow> rejected = new ArrayList<>();
        int rows = 0;
        Iterator<CSVRecord> records = csv.iterator();
        long line = csv.getCurrentLineNumber() + 1;
        while (records.hasNext()) {
            CSVRecord row = records.next();
            rows++;
            try {
                LocalDateTime startedAt = time(row, "start_time");
                SetRow set = SetRow.from(row);
                workouts.computeIfAbsent(startedAt, start -> WorkoutRows.from(row, start)).add(set);
            } catch (RowException e) {
                rejected.add(new RejectedRow((int) line, e.getMessage()));
            }
            // Notes can span lines, so a row does not always start one line after the previous one
            line = csv.getCurrentLineNumber() + 1;
        }
        return new ParsedExport(workouts.values().stream().map(WorkoutRows::toWorkout).toList(), rows, rejected);
    }

    private record SetRow(String exercise, @Nullable Integer supersetId, @Nullable String notes, int index,
                          LoggedSet set) {

        static SetRow from(CSVRecord row) {
            Double weightKg = row.isMapped("weight_kg") ? number(row, "weight_kg")
                    : converted(number(row, "weight_lbs"), KG_PER_POUND);
            Double distanceKm = row.isMapped("distance_miles")
                    ? converted(number(row, "distance_miles"), KM_PER_MILE) : number(row, "distance_km");
            LoggedSet set = new LoggedSet(setType(row), weightKg, wholeNumber(row, "reps"), distanceKm,
                    wholeNumber(row, "duration_seconds"), number(row, "rpe"));
            Integer index = wholeNumber(row, "set_index");
            if (index == null) {
                throw new RowException("set_index is empty");
            }
            return new SetRow(required(row, "exercise_title"), wholeNumber(row, "superset_id"),
                    text(row, "exercise_notes"), index, set);
        }
    }

    private static final class WorkoutRows {

        private final String title;
        private final @Nullable String description;
        private final LocalDateTime startedAt;
        private final LocalDateTime endedAt;
        private final List<List<SetRow>> entries = new ArrayList<>();

        private WorkoutRows(String title, @Nullable String description, LocalDateTime startedAt,
                            LocalDateTime endedAt) {
            this.title = title;
            this.description = description;
            this.startedAt = startedAt;
            this.endedAt = endedAt;
        }

        static WorkoutRows from(CSVRecord row, LocalDateTime startedAt) {
            LocalDateTime endedAt = time(row, "end_time");
            if (endedAt.isBefore(startedAt)) {
                throw new RowException("the workout ends before it starts");
            }
            String title = text(row, "title");
            return new WorkoutRows(title == null ? Workout.UNTITLED : title, text(row, "description"), startedAt, endedAt);
        }

        void add(SetRow row) {
            if (entries.isEmpty() || startsNewEntry(entries.getLast().getLast(), row)) {
                entries.add(new ArrayList<>());
            }
            entries.getLast().add(row);
        }

        /** Set numbers start over when the same exercise is done twice in a row as separate entries. */
        private static boolean startsNewEntry(SetRow previous, SetRow row) {
            return !previous.exercise.equals(row.exercise) || row.index <= previous.index;
        }

        Workout toWorkout() {
            return new Workout(title, description, startedAt, endedAt, entries.stream().map(rows -> {
                SetRow first = rows.getFirst();
                return new Workout.Entry(first.exercise, first.supersetId, first.notes,
                        rows.stream().map(SetRow::set).toList());
            }).toList());
        }
    }

    private static final class RowException extends RuntimeException {

        RowException(String message) {
            super(message);
        }
    }

    private static LocalDateTime time(CSVRecord row, String column) {
        String value = required(row, column);
        try {
            return LocalDateTime.parse(value, TIME);
        } catch (DateTimeParseException e) {
            throw new RowException(column + " is not a date like \"21 Dec 2026, 10:15\": " + shortened(value));
        }
    }

    private static SetType setType(CSVRecord row) {
        String value = required(row, "set_type");
        return switch (value) {
            case "warmup" -> SetType.WARMUP;
            case "normal" -> SetType.NORMAL;
            case "dropset" -> SetType.DROPSET;
            case "failure" -> SetType.FAILURE;
            default -> throw new RowException("unknown set_type: " + shortened(value));
        };
    }

    private static @Nullable Double number(CSVRecord row, String column) {
        BigDecimal value = decimal(row, column);
        return value == null ? null : value.doubleValue();
    }

    private static @Nullable Integer wholeNumber(CSVRecord row, String column) {
        BigDecimal value = decimal(row, column);
        try {
            return value == null ? null : value.intValueExact();
        } catch (ArithmeticException e) {
            throw new RowException(column + " is not a whole number: " + shortened(value.toString()));
        }
    }

    private static @Nullable BigDecimal decimal(CSVRecord row, String column) {
        String value = text(row, column);
        if (value == null) {
            return null;
        }
        BigDecimal number;
        try {
            number = new BigDecimal(value);
        } catch (NumberFormatException e) {
            throw new RowException(column + " is not a number: " + shortened(value));
        }
        // Checked by magnitude first: comparing or converting something like 1e999999999 takes forever
        if (number.precision() > 30 || Math.abs((long) number.precision() - number.scale()) > 30) {
            throw new RowException(column + " is out of range: " + shortened(value));
        }
        if (number.signum() < 0 || number.compareTo(BigDecimal.valueOf(1_000_000)) > 0) {
            throw new RowException(column + " is out of range: " + shortened(value));
        }
        return number;
    }

    private static @Nullable Double converted(@Nullable Double value, double factor) {
        return value == null ? null : value * factor;
    }

    private static String required(CSVRecord row, String column) {
        String value = text(row, column);
        if (value == null) {
            throw new RowException(column + " is empty");
        }
        return value;
    }

    /** Null when the column or its value is missing. */
    private static @Nullable String text(CSVRecord row, String column) {
        if (!row.isSet(column)) {
            return null;
        }
        // Postgres can't store the null character
        String value = row.get(column).replace("\0", "").strip();
        return value.isEmpty() ? null : value;
    }

    private static String shortened(String value) {
        return value.length() <= 40 ? value : value.substring(0, 40) + "…";
    }
}
