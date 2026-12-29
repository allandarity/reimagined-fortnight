package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.StoredWorkout;
import gym.log.Workout;
import jakarta.persistence.EntityManagerFactory;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.RequestBuilder;

class ImportsIT extends IntegrationTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String UNREADABLE = "Push,yesterday,today,,Curl,,,0,normal,20,10,,,\n";

    @Autowired
    EntityManagerFactory database;

    @Test
    void importWorkouts_newWorkouts_leadsStraightToFeedback() throws Exception {
        String result = imported(SECOND + FIRST);
        assertThat(JsonPath.<Integer>read(result, "$.summary.workoutsAdded")).isEqualTo(2);
        assertThat(JsonPath.<String>read(result, "$.newExercises[0].primaryMuscle")).isEqualTo("CHEST");

        String latest = JsonPath.read(result, "$.latestWorkoutId");
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", latest))).andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.startedAt").value("2026-12-14T10:00:00"))
                .andExpect(jsonPath("$.summary.liftsImproved").value(1))
                .andExpect(jsonPath("$.exercises[0].comparison.verdict").value("UP"))
                .andExpect(jsonPath("$.exercises[0].comparison.changePercent").value(5.0))
                .andExpect(jsonPath("$.exercises[0].records[*].kind", contains("BEST_E1RM", "MOST_REPS")))
                .andExpect(jsonPath("$.exercises[0].targetResult.outcome").value("PARTLY"))
                .andExpect(jsonPath("$.exercises[0].targetResult.reps", contains(10, 9)))
                .andExpect(jsonPath("$.exercises[1].targetResult").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.exercises[0].nextTarget.reason").value("TOP_OF_RANGE"))
                .andExpect(jsonPath("$.exercises[0].nextTarget.weightKg").value(82.5))
                .andExpect(jsonPath("$.exercises[1].nextTarget").doesNotHaveJsonPath());

        mvc.perform(signedIn(get("/api/v1/progress/week"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.start").value("2026-12-14"))
                .andExpect(jsonPath("$.totals.liftsImproved").value(1))
                .andExpect(jsonPath("$.previous.workingSets").value(2))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'TRICEPS')].sets").value(0.5));
    }

    @Test
    void importWorkouts_everythingAFileCanHave_comesBackAsLogged() throws Exception {
        String description = "Slept badly, felt \"fine\"";
        String notes = "Paused, \"slow\"\nand deep 💪";
        StoredWorkout logged = new StoredWorkout(UUID.randomUUID(), new Workout("Push ☀️", description,
                MONDAY.atTime(18, 5), MONDAY.atTime(19, 20), List.of(
                        new Workout.Entry(BENCH, 0, notes, List.of(
                                new LoggedSet(SetType.WARMUP, 22.5, 12, null, null, null),
                                new LoggedSet(SetType.NORMAL, 82.25, 8, null, null, 8.5),
                                new LoggedSet(SetType.FAILURE, 82.25, 6, null, null, 10.0),
                                new LoggedSet(SetType.DROPSET, 61.0, 9, null, null, null))),
                        entry("Treadmill", new LoggedSet(SetType.NORMAL, null, null, 2.53, 905, null)))));
        String id = JsonPath.read(imported(logged), "$.latestWorkoutId");

        mvc.perform(signedIn(get("/api/v1/workouts/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.title").value("Push ☀️"))
                .andExpect(jsonPath("$.summary.startedAt").value("2026-12-07T18:05:00"))
                .andExpect(jsonPath("$.summary.minutes").value(75))
                .andExpect(jsonPath("$.description").value(description))
                .andExpect(jsonPath("$.exercises[*].exercise.name", contains(BENCH, "Treadmill")))
                .andExpect(jsonPath("$.exercises[0].notes").value(notes))
                .andExpect(jsonPath("$.exercises[0].sets[*].type", contains("WARMUP", "NORMAL", "FAILURE", "DROPSET")))
                .andExpect(jsonPath("$.exercises[0].sets[*].weightKg", contains(22.5, 82.25, 82.25, 61.0)))
                .andExpect(jsonPath("$.exercises[0].sets[*].reps", contains(12, 8, 6, 9)))
                .andExpect(jsonPath("$.exercises[0].sets[1].rpe").value(8.5))
                .andExpect(jsonPath("$.exercises[0].sets[3].rpe").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.exercises[1].sets[0].distanceKm").value(2.53))
                .andExpect(jsonPath("$.exercises[1].sets[0].durationSeconds").value(905))
                .andExpect(jsonPath("$.exercises[1].sets[0].weightKg").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.exercises[1].sets[0].reps").doesNotHaveJsonPath());
        // No answer says what was a superset, but without it the same file would count as edited
        String again = imported(logged);
        assertThat(JsonPath.<Integer>read(again, "$.summary.workoutsUnchanged")).isEqualTo(1);
        assertThat(JsonPath.<String>read(again, "$.latestWorkoutId")).isEqualTo(id);
    }

    /** What pounds come to has many decimals. Losing one on the way to the database would make every upload an edit. */
    @Test
    void importWorkouts_poundsAndMiles_areConvertedTheSameEveryTime() throws Exception {
        String csv = HEADER.replace("weight_kg", "weight_lbs").replace("distance_km", "distance_miles")
                + FIRST + SECOND;
        String id = JsonPath.read(answer(upload(csv)), "$.latestWorkoutId");
        // 80 pounds are 36.2873896 kg, and 2.5 miles are 4.02336 km
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercises[0].sets[0].weightKg").value(36.29))
                .andExpect(jsonPath("$.exercises[1].sets[0].distanceKm").value(4.02));
        assertThat(JsonPath.<Integer>read(answer(upload(csv)), "$.summary.workoutsUnchanged")).isEqualTo(2);
    }

    @Test
    void importWorkouts_editedWorkout_gainsAndLosesExercisesAndSets() throws Exception {
        String id = JsonPath.read(imported(SECOND), "$.latestWorkoutId");
        String workout = "Push,\"14 Dec 2026, 10:00\",\"14 Dec 2026, 11:00\",,";
        imported(workout + "Squat (Barbell),,Felt good,0,normal,100,5,,,\n"
                + workout + "Bench Press (Barbell),,,0,normal,80,12,,,8\n"
                + workout + "Bench Press (Barbell),,,1,normal,80,9,,,\n"
                + workout + "Treadmill,,,0,normal,,,2.5,900,\n");
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercises[*].exercise.name",
                        contains("Squat (Barbell)", "Bench Press (Barbell)", "Treadmill")))
                .andExpect(jsonPath("$.exercises[0].notes").value("Felt good"))
                .andExpect(jsonPath("$.exercises[1].sets[*].reps", contains(12, 9)));

        imported(workout + "Treadmill,,,0,normal,,,3,900,\n");
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercises[*].exercise.name", contains("Treadmill")))
                .andExpect(jsonPath("$.exercises[0].sets[*].distanceKm", contains(3.0)));
    }

    @Test
    void importWorkouts_removedWorkout_comesBack() throws Exception {
        String latest = JsonPath.read(imported(FIRST + SECOND), "$.latestWorkoutId");
        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", latest))).andExpect(status().isNoContent());
        assertThat(JsonPath.<Integer>read(imported(SECOND), "$.summary.workoutsAdded")).isEqualTo(1);
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$[*].startedAt",
                contains("2026-12-07T10:00:00", "2026-12-14T10:00:00")));
    }

    @Test
    void importWorkouts_afterSettingThingsUp_leavesThoseAlone() throws Exception {
        String bench = JsonPath.read(imported(FIRST), "$.newExercises[0].id");
        mvc.perform(signedIn(put("/api/v1/exercises/{id}", bench)).contentType(MediaType.APPLICATION_JSON).content("""
                {"primaryMuscle": "TRICEPS", "secondaryMuscles": ["CHEST"], "repRange": {"min": 5, "max": 8}}
                """)).andExpect(status().isNoContent());
        mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON).content("""
                {"name": "Push", "exercises": [{"exerciseId": "%s", "sets": 4}]}
                """.formatted(bench))).andExpect(status().isCreated());

        imported(FIRST.replace("80,10", "85,10") + SECOND);
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", bench))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercise.sessions").value(2))
                .andExpect(jsonPath("$.exercise.primaryMuscle").value("TRICEPS"))
                .andExpect(jsonPath("$.exercise.secondaryMuscles", contains("CHEST")))
                .andExpect(jsonPath("$.exercise.customRepRange.max").value(8));
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(1)))
                .andExpect(jsonPath("$.routines[0].saved").value(true))
                .andExpect(jsonPath("$.routines[0].sessions").value(2))
                .andExpect(jsonPath("$.routines[0].exercises[*].sets", contains(4)));
    }

    @Test
    void importWorkouts_exerciseSeenBefore_isNotNew() throws Exception {
        assertThat(newExercises(imported(FIRST))).containsExactly(BENCH);
        assertThat(newExercises(imported(FIRST + SECOND))).containsExactly("Treadmill");
        assertThat(newExercises(imported(FIRST + SECOND))).isEmpty();
    }

    private static List<String> newExercises(String result) {
        return JsonPath.read(result, "$.newExercises[*].name");
    }

    @Test
    void importWorkouts_startTimeChangedInHevy_movesTheWorkout() throws Exception {
        String id = JsonPath.read(imported(FIRST + SECOND), "$.latestWorkoutId");
        // The first a little later with other sets, the second as it was but on another day
        String result = imported(FIRST.replace("7 Dec 2026, 10:00", "7 Dec 2026, 10:20").replace("80,10", "85,10")
                + SECOND.replace("14 Dec", "16 Dec"));
        assertThat(JsonPath.<Integer>read(result, "$.summary.workoutsAdded")).isZero();
        assertThat(JsonPath.<Integer>read(result, "$.summary.workoutsUpdated")).isEqualTo(2);
        assertThat(JsonPath.<String>read(result, "$.latestWorkoutId")).as("links to it keep working").isEqualTo(id);
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$[*].startedAt",
                contains("2026-12-07T10:20:00", "2026-12-16T10:00:00")));

        // The same workout again, in a file that doesn't go back to the ones before
        imported(SECOND.replace("14 Dec", "18 Dec"));
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(3)));
        // Those were deleted in Hevy, and it was done once more a week later
        imported(FIRST.replace("7 Dec 2026, 10:00", "7 Dec 2026, 10:20") + SECOND.replace("14 Dec", "25 Dec"));
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(4)));
    }

    @Test
    void importWorkouts_twiceAtTheSameMoment_addsEveryWorkoutOnce() throws Exception {
        List<String> results = atOnce(() -> imported(FIRST + SECOND), () -> imported(FIRST + SECOND));
        assertThat(results).extracting(result -> JsonPath.<Integer>read(result, "$.summary.workoutsAdded"))
                .containsExactlyInAnyOrder(2, 0);
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(2)));
    }

    /** A workout is recognised by when it started, and people who train together start at the same time. */
    @Test
    void importWorkouts_sameTimeAsSomeoneElse_staysInTheirOwnLog() throws Exception {
        String mine = JsonPath.read(imported(FIRST), "$.latestWorkoutId");
        var partner = person(UUID.randomUUID().toString(), "Sam");
        String theirs = answer(upload(HEADER + FIRST.replace("80,", "60,")).with(partner));
        assertThat(JsonPath.<Integer>read(theirs, "$.summary.workoutsAdded")).isEqualTo(1);
        assertThat(newExercises(theirs)).containsExactly(BENCH);

        mvc.perform(get("/api/v1/workouts").with(partner)).andExpect(jsonPath("$[*].volumeKg", contains(1080.0)));
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", mine))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercises[0].sets[*].weightKg", contains(80.0, 80.0)));
    }

    /** Hibernate only saves in batches with some kinds of ids, and doesn't say so when it stops. */
    @Test
    void importWorkouts_longFile_takesNoMoreStatementsThanAShortOne() throws Exception {
        long statements = statementsFor(IntStream.range(0, 2));
        assertThat(statementsFor(IntStream.range(2, 60))).isEqualTo(statements);
    }

    private long statementsFor(IntStream days) throws Exception {
        List<StoredWorkout> workouts = days.mapToObj(day -> workout(MONDAY.plusDays(day),
                entry("Exercise " + day, set(80, 10), set(80, 8)), entry(BENCH, set(80, 10)))).toList();
        Statistics statistics = database.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        imported(workouts);
        return statistics.getPrepareStatementCount();
    }

    @Test
    void importWorkouts_manyUnreadableRows_listsTheFirstFifty() throws Exception {
        String result = imported(UNREADABLE.repeat(60) + FIRST);
        assertThat(JsonPath.<Integer>read(result, "$.summary.rowsRejected")).isEqualTo(60);
        assertThat(JsonPath.<List<Integer>>read(result, "$.rejectedRows[*].line"))
                .isEqualTo(IntStream.rangeClosed(2, 51).boxed().toList());
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$[*].workingSets", contains(2)));
    }

    @Test
    void importWorkouts_onlyAHeader_addsNothing() throws Exception {
        mvc.perform(upload(HEADER)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.summary.rowsRead").value(0))
                .andExpect(jsonPath("$.summary.workoutsAdded").value(0))
                .andExpect(jsonPath("$.newExercises", hasSize(0)))
                .andExpect(jsonPath("$.rejectedRows", hasSize(0)))
                .andExpect(jsonPath("$.latestWorkoutId").doesNotHaveJsonPath());
    }

    @Test
    void importWorkouts_notAnExport_leavesNothingBehind() throws Exception {
        mvc.perform(upload("a,b\n1,2\n")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("doesn't look like a Hevy workout export")));
        // An empty one, a spreadsheet, and a download that was cut off after the first workout
        for (String file : List.of("", "PK\u0003\u0004\u0000", HEADER + FIRST + "Push,\"14 Dec 2026")) {
            mvc.perform(upload(file)).andExpect(status().isBadRequest())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
        }
        mvc.perform(signedIn(multipart("/api/v1/imports"))).andExpect(status().isBadRequest());
        mvc.perform(signedIn(get("/api/v1/imports"))).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(0)));
    }

    /** Every count is another number, because two that got mixed up would look just as right. */
    @Test
    void listImports_severalUploads_saysWhatEachDid() throws Exception {
        List<String> days = IntStream.range(0, 6)
                .mapToObj(day -> rows(workout(MONDAY.plusDays(day), entry(BENCH, set(80, 10))))).toList();
        imported(String.join("", days.subList(0, 3)));
        String result = answer(upload("december.csv", HEADER + days.getFirst().replace("80.0", "85.0")
                + String.join("", days.subList(1, 6)) + UNREADABLE.repeat(4)));
        assertThat(JsonPath.<Map<String, Object>>read(result, "$.summary")).containsEntry("fileName", "december.csv")
                .containsEntry("rowsRead", 10).containsEntry("workoutsAdded", 3).containsEntry("workoutsUpdated", 1)
                .containsEntry("workoutsUnchanged", 2).containsEntry("rowsRejected", 4);
        assertThat(Instant.parse(JsonPath.<String>read(result, "$.summary.importedAt")))
                .isCloseTo(Instant.now(), within(1, ChronoUnit.MINUTES));
        assertThat(JsonPath.<Object>read(answer(signedIn(get("/api/v1/imports"))), "$[0]"))
                .isEqualTo(JsonPath.read(result, "$.summary"));
    }

    @Test
    void listImports_moreThanTwenty_startsWithTheNewest() throws Exception {
        for (int upload = 1; upload <= 20; upload++) {
            answer(upload(upload + ".csv", HEADER));
        }
        // Not every client sends a name
        answer(upload("", HEADER));
        mvc.perform(signedIn(get("/api/v1/imports"))).andExpect(jsonPath("$", hasSize(20)))
                .andExpect(jsonPath("$[0].fileName").value("workouts.csv"))
                .andExpect(jsonPath("$[1].fileName").value("20.csv"))
                .andExpect(jsonPath("$[19].fileName").value("2.csv"));
        mvc.perform(get("/api/v1/imports").with(person(UUID.randomUUID().toString(), "Sam")))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    private RequestBuilder upload(String fileName, String csv) {
        return signedIn(multipart("/api/v1/imports").file(new MockMultipartFile("file", fileName, "text/csv",
                csv.getBytes(StandardCharsets.UTF_8))));
    }
}
