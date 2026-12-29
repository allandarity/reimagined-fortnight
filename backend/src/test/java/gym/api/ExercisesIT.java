package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.StoredWorkout;
import gym.log.Workout;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class ExercisesIT extends IntegrationTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String SQUAT = "Squat (Barbell)";
    private static final String TREADMILL = "Treadmill";
    private static final LoggedSet RUN = new LoggedSet(SetType.NORMAL, null, null, 2.5, 900, null);

    @Test
    void getExercise_trainedBefore_showsTheVolumeNextToWhatItWas() throws Exception {
        String id = JsonPath.read(imported(FIRST + SECOND.replace("14 Dec", "13 Oct")), "$.newExercises[0].id");
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.status.volume.recentKg").value(360.0))
                .andExpect(jsonPath("$.status.volume.beforeKg").value(240.0))
                .andExpect(jsonPath("$.status.volume.beforeSets").value(0.25))
                .andExpect(jsonPath("$.status.volume.beforeReps").value(3.0))
                .andExpect(jsonPath("$.status.volume.changePercent").value(50.0));
    }

    @Test
    void listExercises_severalExercises_startsWithTheOneDoneMostOften() throws Exception {
        imported(workout(MONDAY, entry(SQUAT, set(100, 5)), entry(BENCH, warmUp(40, 10), set(80, 8))),
                workout(MONDAY.plusDays(2), entry(BENCH, set(82.5, 6)), entry(TREADMILL, RUN)),
                workout(MONDAY.plusDays(4), entry(BENCH, set(80, 9)), entry(TREADMILL, RUN)));
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains(BENCH, TREADMILL, SQUAT)))
                .andExpect(jsonPath("$[*].sessions", contains(3, 2, 1)))
                .andExpect(jsonPath("$[0].primaryMuscle").value("CHEST"))
                .andExpect(jsonPath("$[0].secondaryMuscles", contains("TRICEPS", "SHOULDERS")))
                .andExpect(jsonPath("$[0].customMuscles").value(false))
                .andExpect(jsonPath("$[0].customRepRange").doesNotHaveJsonPath())
                .andExpect(jsonPath("$[0].workingSets").value(3))
                .andExpect(jsonPath("$[0].lastTrained").value("2026-12-11"))
                .andExpect(jsonPath("$[0].heaviestKg").value(82.5))
                .andExpect(jsonPath("$[0].bestE1rmKg").value(104.0));
    }

    @Test
    void getExercise_severalSessions_showsAllOfThem() throws Exception {
        // Newest first, while the answer is oldest first
        String id = id(BENCH, imported(workout(MONDAY.plusWeeks(2), entry(BENCH, set(85, 6))),
                workout(MONDAY.plusWeeks(1), entry(BENCH, set(80, 10))),
                workout(MONDAY, new Workout.Entry(BENCH, null, "Slow down", List.of(set(80, 8))))));
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.sessions[*].startedAt",
                        contains("2026-12-07T18:00:00", "2026-12-14T18:00:00", "2026-12-21T18:00:00")))
                .andExpect(jsonPath("$.sessions[*].volumeKg", contains(640.0, 800.0, 510.0)))
                .andExpect(jsonPath("$.sessions[*].e1rmKg", contains(101.33, 106.67, 102.0)))
                .andExpect(jsonPath("$.sessions[*].currentE1rmKg", contains(101.33, 106.67, 106.67)))
                .andExpect(jsonPath("$.sessions[0].notes").value("Slow down"))
                .andExpect(jsonPath("$.sessions[1].notes").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.records[*].date", contains("2026-12-21", "2026-12-14", "2026-12-14")))
                .andExpect(jsonPath("$.records[0].kind").value("HEAVIEST_WEIGHT"))
                .andExpect(jsonPath("$.records[0].value").value(85.0))
                .andExpect(jsonPath("$.records[0].previousValue").value(80.0))
                .andExpect(jsonPath("$.repBests", hasSize(10)))
                .andExpect(jsonPath("$.repBests[?(@.reps == 6)].weightKg").value(85.0))
                .andExpect(jsonPath("$.repBests[?(@.reps == 10)].weightKg").value(80.0))
                .andExpect(jsonPath("$.repBests[?(@.reps == 10)].date").value("2026-12-14"));
    }

    @Test
    void getExercise_withoutWeights_leavesOutWhatCantBeTold() throws Exception {
        LoggedSet pullUps = new LoggedSet(SetType.NORMAL, null, 10, null, null, 8.0);
        String result = imported(workout(MONDAY, entry(TREADMILL, RUN), entry("Pull Up", pullUps)));
        for (String exercise : List.of(TREADMILL, "Pull Up")) {
            mvc.perform(signedIn(get("/api/v1/exercises/{id}", id(exercise, result)))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.exercise.heaviestKg").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.exercise.bestE1rmKg").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.sessions[0].e1rmKg").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.sessions[0].currentE1rmKg").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.sessions[0].sets[0].weightKg").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.sessions[0].workingSets").value(1))
                    .andExpect(jsonPath("$.repBests", hasSize(0)))
                    .andExpect(jsonPath("$.records", hasSize(0)));
        }
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id(TREADMILL, result))))
                .andExpect(jsonPath("$.sessions[0].topSet").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.sessions[0].averageRpe").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.sessions[0].sets[0].distanceKm").value(2.5))
                .andExpect(jsonPath("$.sessions[0].sets[0].durationSeconds").value(900));
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id("Pull Up", result))))
                .andExpect(jsonPath("$.sessions[0].topSet.reps").value(10))
                .andExpect(jsonPath("$.sessions[0].averageRpe").value(8.0));
    }

    @Test
    void updateExerciseSettings_anotherMuscle_movesItsSets() throws Exception {
        String legPress = "Leg Press (Machine)";
        String id = id(legPress, imported(workout(MONDAY,
                entry(legPress, set(120, 10), set(120, 10), set(120, 10), set(120, 10)))));
        assertThat(setsThisWeek()).isEqualTo(Map.of("QUADS", 4.0, "GLUTES", 2.0));
        assertThat(setsAWeek("QUADS", "GLUTES", "HAMSTRINGS")).containsExactly(1.0, 0.5, 0.0);

        mvc.perform(settings(id, """
                {"primaryMuscle": "GLUTES", "secondaryMuscles": ["HAMSTRINGS", "QUADS"]}
                """)).andExpect(status().isNoContent());
        assertThat(setsThisWeek()).isEqualTo(Map.of("QUADS", 2.0, "GLUTES", 4.0, "HAMSTRINGS", 2.0));
        assertThat(setsAWeek("QUADS", "GLUTES", "HAMSTRINGS")).containsExactly(0.5, 1.0, 0.5);
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(jsonPath("$[0].primaryMuscle").value("GLUTES"))
                .andExpect(jsonPath("$[0].secondaryMuscles", contains("HAMSTRINGS", "QUADS")))
                .andExpect(jsonPath("$[0].customMuscles").value(true));
    }

    private Map<String, Double> setsThisWeek() throws Exception {
        List<Map<String, Object>> muscles = JsonPath.read(answer(signedIn(get("/api/v1/progress/week"))), "$.muscles");
        return muscles.stream()
                .collect(Collectors.toMap(row -> (String) row.get("muscle"), row -> (Double) row.get("sets")));
    }

    /** Over the last four weeks. */
    private List<Double> setsAWeek(String... muscles) throws Exception {
        String history = answer(signedIn(get("/api/v1/progress/muscles")));
        return Stream.of(muscles).map(muscle -> JsonPath.<List<Double>>read(history,
                "$.rows[?(@.muscle == '" + muscle + "')].recentSets").getFirst()).toList();
    }

    @Test
    void updateExerciseSettings_repRange_countsWhereverATargetShows() throws Exception {
        String result = imported(workout("Push", MONDAY.minusWeeks(2), entry(BENCH, set(80, 10))),
                workout("Push", MONDAY.minusWeeks(1), entry(BENCH, set(80, 10))),
                workout("Push", MONDAY, entry(BENCH, set(80, 10))));
        String id = id(BENCH, result);
        String latest = JsonPath.read(result, "$.latestWorkoutId");
        var derived = tuple(Map.of("min", 8, "max", 12), false);
        assertThat(targets(id, latest)).extracting("repRange", "customRange").containsOnly(derived);

        String muscles = "\"primaryMuscle\": \"CHEST\", \"secondaryMuscles\": [\"TRICEPS\", \"SHOULDERS\"]";
        mvc.perform(settings(id, "{" + muscles + ", \"repRange\": {\"min\": 5, \"max\": 8}}"))
                .andExpect(status().isNoContent());
        assertThat(targets(id, latest)).extracting("repRange", "customRange", "reason")
                .containsOnly(tuple(Map.of("min", 5, "max", 8), true, "TOP_OF_RANGE"));
        // The muscles were the same as the guess, which can still get better
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id)))
                .andExpect(jsonPath("$.exercise.customMuscles").value(false));

        mvc.perform(settings(id, "{" + muscles + "}")).andExpect(status().isNoContent());
        assertThat(targets(id, latest)).extracting("repRange", "customRange").containsOnly(derived);
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id)))
                .andExpect(jsonPath("$.exercise.customRepRange").doesNotHaveJsonPath());
    }

    /** From every page that says what to aim for. */
    private List<Map<String, Object>> targets(String exercise, String latestWorkout) throws Exception {
        return List.of(JsonPath.read(answer(signedIn(get("/api/v1/exercises/{id}", exercise))), "$.status.nextTarget"),
                JsonPath.read(answer(signedIn(get("/api/v1/progress/lifts"))), "$[0].nextTarget"),
                JsonPath.read(answer(signedIn(get("/api/v1/workouts/{id}", latestWorkout))), "$.exercises[0].nextTarget"),
                JsonPath.read(answer(signedIn(get("/api/v1/routines"))), "$.routines[0].exercises[0].nextTarget"),
                JsonPath.read(answer(signedIn(get("/api/v1/routines/next-week"))),
                        "$.workouts[0].exercises[0].nextTarget"));
    }

    @Test
    void updateExerciseSettings_outsideTheContract_changesNothing() throws Exception {
        String id = id(BENCH, imported(FIRST));
        String valid = "{\"primaryMuscle\": \"TRICEPS\", \"secondaryMuscles\": [\"CHEST\"], "
                + "\"repRange\": {\"min\": 5, \"max\": 8}}";
        String six = "\"CHEST\", \"SHOULDERS\", \"LATS\", \"UPPER_BACK\", \"BICEPS\", \"FOREARMS\"";
        mvc.perform(settings(id, valid)).andExpect(status().isNoContent());
        List<Integer> answers = new ArrayList<>();
        for (String refused : List.of(valid.replace("\"CHEST\"", six + ", \"ABS\""),
                valid.replace("\"min\": 5", "\"min\": 0"), valid.replace("\"max\": 8", "\"max\": 51"),
                valid.replace("\"min\": 5", "\"min\": 9"),
                valid.replace("TRICEPS", "NECK"), valid.replace("CHEST", "NECK"),
                valid.replace("\"primaryMuscle\": \"TRICEPS\", ", ""))) {
            answers.add(mvc.perform(settings(id, refused)).andReturn().getResponse().getStatus());
        }
        assertThat(answers).containsOnly(400);
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id)))
                .andExpect(jsonPath("$.exercise.primaryMuscle").value("TRICEPS"))
                .andExpect(jsonPath("$.exercise.secondaryMuscles", contains("CHEST")))
                .andExpect(jsonPath("$.exercise.customRepRange.min").value(5))
                .andExpect(jsonPath("$.exercise.customRepRange.max").value(8));

        // The most that is allowed
        mvc.perform(settings(id, valid.replace("\"CHEST\"", six).replace("\"min\": 5", "\"min\": 1")
                .replace("\"max\": 8", "\"max\": 50"))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id)))
                .andExpect(jsonPath("$.exercise.secondaryMuscles", hasSize(6)))
                .andExpect(jsonPath("$.exercise.customRepRange.max").value(50));
    }

    @Test
    void deleteWorkout_lastOneOfAnExercise_hidesItUntilItIsDoneAgain() throws Exception {
        StoredWorkout both = workout(MONDAY, entry(BENCH, set(80, 8)), entry(SQUAT, set(100, 5)));
        StoredWorkout onlyBench = workout(MONDAY.plusDays(2), entry(BENCH, set(80, 9)));
        String id = id(SQUAT, imported(both, onlyBench));
        mvc.perform(settings(id, "{\"primaryMuscle\": \"GLUTES\", \"secondaryMuscles\": [\"QUADS\"]}"))
                .andExpect(status().isNoContent());

        String oldest = JsonPath.read(answer(signedIn(get("/api/v1/workouts"))), "$[0].id");
        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", oldest))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id))).andExpect(status().isNotFound());
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(jsonPath("$[*].name", contains(BENCH)));

        imported(both, onlyBench);
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercise.primaryMuscle").value("GLUTES"))
                .andExpect(jsonPath("$.sessions", hasSize(1)));
    }

    private MockHttpServletRequestBuilder settings(String exercise, String settings) {
        return signedIn(put("/api/v1/exercises/{id}", exercise)).contentType(MediaType.APPLICATION_JSON)
                .content(settings);
    }

    /** @param result of the upload that had the exercise for the first time */
    private static String id(String exercise, String result) {
        return JsonPath.<List<String>>read(result, "$.newExercises[?(@.name == '" + exercise + "')].id").getFirst();
    }
}
