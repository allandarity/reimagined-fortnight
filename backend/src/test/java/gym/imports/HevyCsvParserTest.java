package gym.imports;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.Workout;
import gym.shared.InvalidRequestException;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class HevyCsvParserTest {

    private static final String HEADER = """
            "title","start_time","end_time","description","exercise_title","superset_id","exercise_notes",\
            "set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"
            """;
    private static final String WORKOUT = "\"Push ☀️\",\"21 Dec 2026, 10:15\",\"21 Dec 2026, 11:38\",\"\",";

    private static ParsedExport parse(String csv) {
        return new HevyCsvParser().parse(new ByteArrayInputStream(csv.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void parse_rowsOfTwoWorkouts_groupsThemIntoWorkoutsAndExercises() {
        ParsedExport export = parse(HEADER
                + WORKOUT + "\"Overhead Press (Barbell)\",,\"\",0,\"warmup\",20,12,,,6\n"
                + WORKOUT + "\"Overhead Press (Barbell)\",,\"\",1,\"normal\",42.5,10,,,8.5\n"
                + WORKOUT + "\"Treadmill\",,\"Easy\",0,\"normal\",,,2.5,900,\n"
                + "\"Legs\",\"1 Sep 2026, 09:00\",\"1 Sep 2026, 10:00\",\"\",\"Squat (Barbell)\",0,\"\",0,\"normal\",100,5,,,\n");
        assertThat(export.rowsRead()).isEqualTo(4);
        assertThat(export.rejectedRows()).isEmpty();
        assertThat(export.workouts()).hasSize(2);

        Workout push = export.workouts().getFirst();
        assertThat(push.title()).isEqualTo("Push ☀️");
        assertThat(push.description()).isNull();
        assertThat(push.startedAt()).isEqualTo(LocalDateTime.of(2026, 12, 21, 10, 15));
        assertThat(push.entries()).extracting(Workout.Entry::exerciseName)
                .containsExactly("Overhead Press (Barbell)", "Treadmill");
        assertThat(push.entries().getFirst().sets()).containsExactly(
                new LoggedSet(SetType.WARMUP, 20.0, 12, null, null, 6.0),
                new LoggedSet(SetType.NORMAL, 42.5, 10, null, null, 8.5));
        assertThat(push.entries().getLast().sets()).containsExactly(
                new LoggedSet(SetType.NORMAL, null, null, 2.5, 900, null));
        assertThat(export.workouts().getLast().entries().getFirst().supersetId()).isZero();
    }

    @Test
    void parse_sameExerciseTwiceInARow_keepsThemApart() {
        ParsedExport export = parse(HEADER
                + WORKOUT + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",1,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",0,\"normal\",15,12,,,\n");
        assertThat(export.workouts().getFirst().entries()).hasSize(2);
    }

    @Test
    void parse_unreadableRows_skipsThemAndSaysWhere() {
        ParsedExport export = parse(HEADER
                + WORKOUT + "\"Curl\",,\"Notes over\ntwo lines\",0,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",1,\"normal\",heavy,12,,,\n"
                + WORKOUT + "\"\",,\"\",0,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",2,\"mystery\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",3,\"normal\",20,12,,,\n");
        assertThat(export.rejectedRows()).containsExactly(
                new RejectedRow(4, "weight_kg is not a number: heavy"),
                new RejectedRow(5, "exercise_title is empty"),
                new RejectedRow(6, "unknown set_type: mystery"));
        assertThat(export.workouts().getFirst().entries().getFirst().sets()).hasSize(2);
        assertThat(export.workouts().getFirst().entries().getFirst().notes()).isEqualTo("Notes over\ntwo lines");
    }

    @Test
    void parse_everyKindOfUnreadableRow_explainsWhatIsWrong() {
        String endsFirst = WORKOUT.replace("11:38", "09:00");
        ParsedExport export = parse(HEADER
                + WORKOUT + "\"Curl\",,\"\",,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",1,\"normal\",20,8.5,,,\n"
                + WORKOUT.replace("21 Dec 2026, 10:15", "yesterday") + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n"
                + WORKOUT.replace("2026", "+20260") + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n"
                + endsFirst.replace("10:15", "10:30") + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",1,\"" + "x".repeat(50) + "\",20,12,,,\n");
        assertThat(export.rejectedRows()).extracting(RejectedRow::reason).containsExactly(
                "set_index is empty",
                "reps is not a whole number: 8.5",
                "start_time is not a date like \"21 Dec 2026, 10:15\": yesterday",
                "start_time is not a date like \"21 Dec 2026, 10:15\": 21 Dec +20260, 10:15",
                "the workout ends before it starts",
                "unknown set_type: " + "x".repeat(40) + "…");
        assertThat(export.workouts()).isEmpty();
    }

    @Test
    void parse_everyTypeOfSet_isRecognised() {
        ParsedExport export = parse(HEADER
                + WORKOUT + "\"Curl\",,\"\",0,\"warmup\",10,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",1,\"normal\",20,12,,,\n"
                + WORKOUT + "\"Curl\",,\"\",2,\"failure\",20,9,,,\n"
                + WORKOUT + "\"Curl\",,\"\",3,\"dropset\",15,8,,,\n");
        assertThat(export.workouts().getFirst().entries().getFirst().sets()).extracting(LoggedSet::type)
                .containsExactly(SetType.WARMUP, SetType.NORMAL, SetType.FAILURE, SetType.DROPSET);
    }

    @Test
    void parse_workoutWithoutATitle_isUntitled() {
        ParsedExport export = parse(HEADER + WORKOUT.replace("Push ☀️", "") + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n");
        assertThat(export.workouts().getFirst().title()).isEqualTo(Workout.UNTITLED);
    }

    @ParameterizedTest
    @ValueSource(strings = {"-5", "NaN", "1e999999999", "1e-999999999", "99999999"})
    void parse_impossibleNumber_rejectsTheRow(String weight) {
        ParsedExport export = parse(HEADER + WORKOUT + "\"Curl\",,\"\",0,\"normal\"," + weight + ",12,,,\n");
        assertThat(export.rejectedRows()).hasSize(1);
        assertThat(export.workouts()).isEmpty();
    }

    @Test
    void parse_poundsAndMiles_convertsToKilosAndKilometres() {
        ParsedExport export = parse(HEADER.replace("weight_kg", "weight_lbs").replace("distance_km", "distance_miles")
                + WORKOUT + "\"Curl\",,\"\",0,\"normal\",100,12,1,,\n");
        LoggedSet set = export.workouts().getFirst().entries().getFirst().sets().getFirst();
        assertThat(set.weightKg()).isEqualTo(45.359, within(0.001));
        assertThat(set.distanceKm()).isEqualTo(1.609, within(0.001));
    }

    @Test
    void parse_fileSavedByASpreadsheet_isAccepted() {
        String csv = HEADER + WORKOUT + "\"Curl\",,\"\",0,\"normal\",20,12,,,\n";
        assertThat(parse("\uFEFF" + csv.replace("\n", "\r\n")).workouts()).hasSize(1);
    }

    @Test
    void parse_notAnExport_throws() {
        assertThatThrownBy(() -> parse("name,age\nAnna,30\n")).isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("Missing columns: end_time, exercise_title");
        assertThatThrownBy(() -> parse("")).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> parse(HEADER + "\"never closed")).isInstanceOf(InvalidRequestException.class);
    }
}
