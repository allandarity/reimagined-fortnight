package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import gym.log.StoredWorkout;
import gym.log.Workout;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

class RoutinesIT extends IntegrationTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String PRESS = "Overhead Press (Barbell)";
    private static final String CURL = "Bicep Curl (Dumbbell)";
    private static final String SQUAT = "Squat (Barbell)";

    @Test
    void createRoutine_twiceAtTheSameMoment_isKeptOnce() throws Exception {
        String plan = "{\"name\": \"Push\", \"exercises\": [{\"exerciseId\": \"%s\", \"sets\": 3}]}"
                .formatted(JsonPath.<String>read(imported(FIRST), "$.newExercises[0].id"));
        assertThat(atOnce(() -> settingUp(plan), () -> settingUp(plan))).contains(201).isSubsetOf(201, 400, 409);
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(1)));
    }

    private int settingUp(String plan) throws Exception {
        return mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON).content(plan))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void updateRoutine_learned_canBeLearnedAgain() throws Exception {
        Map<String, String> ids = ids(imported(IntStream.range(0, 3).mapToObj(week -> workout("Push",
                MONDAY.plusWeeks(week), entry(BENCH, set(80, 8), set(80, 8), set(80, 8)),
                entry(PRESS, set(40, 8), set(40, 8)))).toList()));
        String id = JsonPath.read(answer(signedIn(get("/api/v1/routines"))), "$.routines[0].id");
        assertThat(planOf(id)).containsExactly("3 x " + BENCH, "2 x " + PRESS);
        mvc.perform(signedIn(delete("/api/v1/routines/{id}", id))).andExpect(status().isNotFound());

        mvc.perform(signedIn(change(id, ids, "4 x " + PRESS))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines[*].id", contains(id)))
                .andExpect(jsonPath("$.routines[0].saved").value(true))
                .andExpect(jsonPath("$.routines[0].learnable").value(true))
                .andExpect(jsonPath("$.routines[0].sessions").value(3));
        assertThat(planOf(id)).containsExactly("4 x " + PRESS);

        mvc.perform(signedIn(delete("/api/v1/routines/{id}", id))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines[*].id", contains(id)))
                .andExpect(jsonPath("$.routines[0].saved").value(false))
                .andExpect(jsonPath("$.routines[0].learnable").value(true));
        assertThat(planOf(id)).containsExactly("3 x " + BENCH, "2 x " + PRESS);
    }

    @Test
    void createRoutine_nameInOtherLetters_isTheSameRoutine() throws Exception {
        Map<String, String> ids = ids(imported(FIRST + SECOND + rows(IntStream.range(0, 3)
                .mapToObj(day -> workout("Legs", MONDAY.plusDays(day), entry(SQUAT, set(100, 5))))
                .toArray(StoredWorkout[]::new))));
        answer(signedIn(setUp(" PUSH ", ids, "3 x " + BENCH)));
        for (String taken : List.of("Push", "push ", "LEGS")) {
            mvc.perform(signedIn(setUp(taken, ids, "3 x " + BENCH))).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("You already have a routine called " + taken.strip() + "."));
        }
        // As in an export, a character that can't be stored doesn't count
        mvc.perform(signedIn(setUp("Pu\\u0000sh", ids, "3 x " + BENCH))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("You already have a routine called Push."));
        // The workouts in the log are called Push, and count towards it all the same
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(2)))
                .andExpect(jsonPath("$.routines[?(@.name == 'PUSH')].sessions", contains(2)))
                .andExpect(jsonPath("$.routines[?(@.name == 'Legs')].saved", contains(false)));
    }

    @Test
    void updateRoutine_anotherPlan_keepsItsOrderAndSets() throws Exception {
        Map<String, String> ids = ids(imported(workout(MONDAY, entry(BENCH, set(80, 8)), entry(CURL, set(15, 8)),
                entry(PRESS, set(40, 8)), entry(SQUAT, set(100, 8)))));
        String[] first = {"3 x " + SQUAT, "4 x " + BENCH, "2 x " + CURL};
        String id = JsonPath.read(answer(signedIn(setUp("Full body", ids, first))), "$.id");
        assertThat(planOf(id)).containsExactly(first);

        String[] shorter = {"5 x " + CURL};
        String[] longer = {"1 x " + BENCH, "20 x " + PRESS, "2 x " + CURL, "4 x " + SQUAT};
        String[] movedAround = {"4 x " + SQUAT, "2 x " + CURL, "20 x " + PRESS, "1 x " + BENCH};
        for (String[] plan : List.of(shorter, longer, movedAround)) {
            mvc.perform(signedIn(change(id, ids, plan))).andExpect(status().isNoContent());
            assertThat(planOf(id)).containsExactly(plan);
        }
    }

    @Test
    void createRoutine_exerciseOfSomeoneElse_isNotFound() throws Exception {
        var sam = person(UUID.randomUUID().toString(), "Sam");
        Map<String, String> theirs = ids(answer(upload(HEADER + FIRST).with(sam)));
        Map<String, String> own = ids(imported(FIRST));
        mvc.perform(signedIn(setUp("Push", theirs, "3 x " + BENCH))).andExpect(status().isNotFound());
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(0)));

        String id = JsonPath.read(answer(signedIn(setUp("Push", own, "3 x " + BENCH))), "$.id");
        mvc.perform(signedIn(change(id, theirs, "5 x " + BENCH))).andExpect(status().isNotFound());
        assertThat(planOf(id)).containsExactly("3 x " + BENCH);
    }

    /** The id of a routine follows from its name, so theirs are the same. */
    @Test
    void createRoutine_nameSomeoneElseHas_isKeptForBoth() throws Exception {
        var alex = person(user, "Alex");
        var sam = person(UUID.randomUUID().toString(), "Sam");
        Map<String, String> ofAlex = ids(answer(upload(HEADER + FIRST).with(alex)));
        Map<String, String> ofSam = ids(answer(upload(HEADER + FIRST).with(sam)));
        String id = JsonPath.read(answer(setUp("Push", ofAlex, "3 x " + BENCH).with(alex)), "$.id");
        mvc.perform(setUp("Push", ofSam, "5 x " + BENCH).with(sam)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(id));
        assertThat(planOf(id, alex)).containsExactly("3 x " + BENCH);
        assertThat(planOf(id, sam)).containsExactly("5 x " + BENCH);

        mvc.perform(change(id, ofSam, "4 x " + BENCH).with(sam)).andExpect(status().isNoContent());
        assertThat(planOf(id, alex)).containsExactly("3 x " + BENCH);
        mvc.perform(delete("/api/v1/routines/{id}", id).with(sam)).andExpect(status().isNoContent());
        assertThat(planOf(id, alex)).containsExactly("3 x " + BENCH);
        mvc.perform(get("/api/v1/routines").with(sam)).andExpect(jsonPath("$.routines", hasSize(0)));
    }

    @Test
    void createRoutine_outsideTheContract_changesNothing() throws Exception {
        Map<String, String> ids = ids(imported(workout(MONDAY, IntStream.rangeClosed(1, 31)
                .mapToObj(number -> entry("Exercise " + number, set(20, 10))).toArray(Workout.Entry[]::new))));
        for (var refused : List.of(setUp("Push", ids, "0 x Exercise 1"), setUp("Push", ids, "21 x Exercise 1"),
                setUp("  ", ids, "3 x Exercise 1"), setUp("x".repeat(81), ids, "3 x Exercise 1"), setUp("Push", ids),
                setUp("Push", ids, "3 x Exercise 1", "3 x Exercise 1"), setUp("Push", ids, oneOfEach(31)))) {
            mvc.perform(signedIn(refused)).andExpect(status().isBadRequest());
        }
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(0)));
        mvc.perform(signedIn(change(UUID.randomUUID().toString(), ids, "3 x Exercise 1")))
                .andExpect(status().isNotFound());

        String id = JsonPath.read(answer(signedIn(setUp("x".repeat(80), ids, oneOfEach(30)))), "$.id");
        assertThat(planOf(id)).containsExactly(oneOfEach(30));
        mvc.perform(signedIn(change(id, ids, "20 x Exercise 1"))).andExpect(status().isNoContent());
        for (var refused : List.of(change(id, ids, "0 x Exercise 1"), change(id, ids, "21 x Exercise 1"),
                change(id, ids, oneOfEach(31)))) {
            mvc.perform(signedIn(refused)).andExpect(status().isBadRequest());
        }
        assertThat(planOf(id)).containsExactly("20 x Exercise 1");
    }

    private static String[] oneOfEach(int exercises) {
        return IntStream.rangeClosed(1, exercises).mapToObj(number -> "1 x Exercise " + number).toArray(String[]::new);
    }

    @Test
    void getRoutine_workoutsRemoved_stillShowsThePlan() throws Exception {
        Map<String, String> ids = ids(imported(workout("Test day", MONDAY, entry(SQUAT, set(100, 5))),
                workout("Another one", MONDAY.plusDays(1), entry(BENCH, set(80, 8)))));
        String id = JsonPath.read(answer(signedIn(setUp("Full body", ids, "3 x " + SQUAT, "4 x " + BENCH))), "$.id");
        List<String> workouts = JsonPath.read(answer(signedIn(get("/api/v1/workouts"))), "$[*].id");

        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", workouts.getFirst()))).andExpect(status().isNoContent());
        assertThat(planOf(id)).containsExactly("3 x " + SQUAT, "4 x " + BENCH);
        mvc.perform(signedIn(get("/api/v1/routines")))
                .andExpect(jsonPath("$.routines[0].exercises[0].volume").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.routines[0].exercises[0].trend").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.routines[0].exercises[0].nextTarget").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.routines[0].exercises[1].volume.lastSessionKg").value(640.0))
                .andExpect(jsonPath("$.routines[0].exercises[1].trend").value("NEW"))
                .andExpect(jsonPath("$.routines[0].exercises[1].nextTarget.lastSets[0].weightKg").value(80.0));

        // Without any workout left there is still the plan
        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", workouts.getLast()))).andExpect(status().isNoContent());
        assertThat(planOf(id)).containsExactly("3 x " + SQUAT, "4 x " + BENCH);
        mvc.perform(signedIn(get("/api/v1/routines/next-week").param("today", "2026-12-08"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.workouts[0].exercises[*].exercise.name", contains(SQUAT, BENCH)))
                .andExpect(jsonPath("$.workouts[0].exercises[*].nextTarget", hasSize(0)));
    }

    @Test
    void createRoutine_beforeItsFirstWorkout_isNext() throws Exception {
        Map<String, String> ids = ids(imported(workout("Test day", MONDAY, entry(SQUAT, set(100, 5)))));
        String id = JsonPath.read(answer(signedIn(setUp("Legs", ids, "3 x " + SQUAT))), "$.id");
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.nextId").value(id))
                .andExpect(jsonPath("$.routines[0].current").value(true))
                .andExpect(jsonPath("$.routines[0].learnable").value(false))
                .andExpect(jsonPath("$.routines[0].sessions").value(0))
                .andExpect(jsonPath("$.routines[0].lastDone").doesNotHaveJsonPath());

        imported(workout("Legs", MONDAY.plusDays(2), entry(SQUAT, set(100, 5))));
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines[0].sessions").value(1))
                .andExpect(jsonPath("$.routines[0].lastDone").value("2026-12-09"))
                .andExpect(jsonPath("$.routines[0].daysBetween").doesNotHaveJsonPath());
    }

    @Test
    void getNextWeek_twoRoutines_startsWithTheOneWhoseTurnItIs() throws Exception {
        // Mondays and Thursdays, the last one on New Year's Eve
        imported(IntStream.range(0, 4).boxed().flatMap(week -> Stream.of(
                workout("Push", MONDAY.plusWeeks(week), entry(BENCH, set(80, 8), set(80, 8), set(80, 8))),
                workout("Legs", MONDAY.plusWeeks(week).plusDays(3), entry(SQUAT, set(100, 5), set(100, 5))))).toList());
        String routines = answer(signedIn(get("/api/v1/routines")));
        String next = JsonPath.read(routines, "$.nextId");
        List<Object> target = JsonPath.read(routines,
                "$.routines[?(@.id == '%s')].exercises[0].nextTarget".formatted(next));

        mvc.perform(signedIn(get("/api/v1/routines/next-week").param("today", "2027-01-01"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.start").value("2027-01-04"))
                .andExpect(jsonPath("$.end").value("2027-01-10"))
                .andExpect(jsonPath("$.workouts[*].date", contains("2027-01-04", "2027-01-07")))
                .andExpect(jsonPath("$.workouts[*].routine.name", contains("Push", "Legs")))
                .andExpect(jsonPath("$.workouts[0].routine.id").value(next))
                .andExpect(jsonPath("$.workouts[*].exercises[*].usualSets", contains(3, 2)))
                .andExpect(jsonPath("$.workouts[0].exercises[0].nextTarget").value(target.getFirst()));
    }

    @Test
    void getNextWeek_withoutARoutine_getsAnAnswerToo() throws Exception {
        // On a Sunday next week is tomorrow, and on a Monday it is a week away
        for (String[] each : new String[][] {{"", "2026-12-20", "2026-12-21"}, {FIRST, "2026-12-21", "2026-12-28"}}) {
            imported(each[0]);
            mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.routines", hasSize(0)))
                    .andExpect(jsonPath("$.nextId").doesNotHaveJsonPath());
            mvc.perform(signedIn(get("/api/v1/routines/next-week").param("today", each[1])))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.start").value(each[2]))
                    .andExpect(jsonPath("$.workouts", hasSize(0)));
        }
    }

    @Test
    void getRoutine_severalWorkouts_saysWhatWasDoneAndLeftOut() throws Exception {
        // Not in the order they were done
        imported(workout("Push", MONDAY.plusWeeks(2), entry(BENCH, set(80, 10), set(80, 10)),
                        entry(PRESS, set(40, 10)), entry(CURL, set(20, 10))),
                workout("Push", MONDAY, entry(BENCH, set(80, 10)), entry(PRESS, set(40, 10), set(40, 10))),
                workout("Push", MONDAY.plusWeeks(1),
                        entry(BENCH, warmUp(40, 10), set(80, 10), set(80, 10), set(80, 10))));
        String id = JsonPath.read(answer(signedIn(get("/api/v1/routines"))), "$.routines[0].id");
        mvc.perform(signedIn(get("/api/v1/routines/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.workouts[*].startedAt",
                        contains("2026-12-07T18:00:00", "2026-12-14T18:00:00", "2026-12-21T18:00:00")))
                .andExpect(jsonPath("$.routine.volumesKg", contains(1600.0, 2400.0, 2200.0)))
                .andExpect(jsonPath("$.routine.daysBetween").value(7))
                .andExpect(jsonPath("$.attendance[*].exercise.name", contains(BENCH, PRESS, CURL)))
                .andExpect(jsonPath("$.attendance[*].planned", contains(true, true, false)))
                .andExpect(jsonPath("$.attendance[0].sets", contains(1, 3, 2)))
                .andExpect(jsonPath("$.attendance[1].sets", contains(2, 0, 1)))
                .andExpect(jsonPath("$.attendance[1].volumesKg", contains(800.0, 0.0, 400.0)));
    }

    /** The exercises that an upload added, by name. */
    private static Map<String, String> ids(String result) {
        List<Map<String, String>> exercises = JsonPath.read(result, "$.newExercises");
        return exercises.stream().collect(Collectors.toMap(each -> each.get("name"), each -> each.get("id")));
    }

    /** @param plan in order, as in "3 x Squat (Barbell)" */
    private static MockHttpServletRequestBuilder setUp(String name, Map<String, String> ids, String... plan) {
        return post("/api/v1/routines").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"%s\", \"exercises\": %s}".formatted(name, exercises(ids, plan)));
    }

    private static MockHttpServletRequestBuilder change(String id, Map<String, String> ids, String... plan) {
        return put("/api/v1/routines/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .content("{\"exercises\": %s}".formatted(exercises(ids, plan)));
    }

    private static String exercises(Map<String, String> ids, String... plan) {
        return Stream.of(plan).map(line -> line.split(" x ", 2))
                .map(line -> "{\"exerciseId\": \"%s\", \"sets\": %s}".formatted(ids.get(line[1]), line[0]))
                .collect(Collectors.joining(", ", "[", "]"));
    }

    private List<String> planOf(String id) throws Exception {
        return planOf(id, person(user, "Alex"));
    }

    /** Written down the same way. */
    private List<String> planOf(String id, RequestPostProcessor person) throws Exception {
        String routine = answer(get("/api/v1/routines/{id}", id).with(person));
        List<String> names = JsonPath.read(routine, "$.routine.exercises[*].exercise.name");
        List<Integer> sets = JsonPath.read(routine, "$.routine.exercises[*].sets");
        return IntStream.range(0, names.size()).mapToObj(place -> sets.get(place) + " x " + names.get(place)).toList();
    }
}
