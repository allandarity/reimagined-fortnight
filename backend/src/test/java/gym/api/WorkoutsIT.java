package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static gym.Shorthand.workout;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import gym.log.StoredWorkout;
import gym.log.Workout;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class WorkoutsIT extends IntegrationTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String SQUAT = "Squat (Barbell)";
    private static final String ROW = "Seated Row (Machine)";
    private static final String CURL = "Hammer Curl";

    /** Their ids, oldest first. */
    private List<String> logged(StoredWorkout... workouts) throws Exception {
        imported(workouts);
        return JsonPath.read(answer(signedIn(get("/api/v1/workouts"))), "$[*].id");
    }

    private ResultActions review(String id) throws Exception {
        return mvc.perform(signedIn(get("/api/v1/workouts/{id}", id))).andExpect(status().isOk());
    }

    /** Every number is another one, because two that got mixed up would look just as right. */
    @Test
    void listWorkouts_severalWorkouts_areOldestFirstWithTheirNumbers() throws Exception {
        // Until after midnight, so that it would show if a time zone got in between
        StoredWorkout late = new StoredWorkout(UUID.randomUUID(), new Workout("Late", null,
                MONDAY.plusDays(7).atTime(23, 30), MONDAY.plusDays(8).atTime(0, 45), List.of(
                        // Two records, and of the sets at RPE 10 only the third squat had a rep left
                        entry(BENCH, warmUp(40, 10), set(80, 12, 10), set(80, 11, 10), set(80, 10, 10), set(80, 9, 10)),
                        entry(SQUAT, set(105, 5, 10), set(105, 4, 10), set(105, 3, 10), set(105, 3, 10)),
                        // Better than last time, but not than the time before that
                        entry(ROW, set(65, 10)),
                        entry(CURL, set(20, 12)),
                        entry("Lat Pulldown (Cable)", set(50, 10)))));
        imported(late, workout("Back", MONDAY, entry(ROW, set(70, 10))),
                workout("Full", MONDAY.plusDays(2), entry(BENCH, set(80, 10)), entry(SQUAT, set(100, 5)),
                        entry(ROW, set(60, 10)), entry(CURL, set(20, 12))));
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", contains("Back", "Full", "Late")))
                .andExpect(jsonPath("$[2].startedAt").value("2026-12-14T23:30:00"))
                .andExpect(jsonPath("$[2].minutes").value(75))
                .andExpect(jsonPath("$[2].exercises").value(5))
                .andExpect(jsonPath("$[2].workingSets").value(11))
                .andExpect(jsonPath("$[2].volumeKg").value(6325.0))
                .andExpect(jsonPath("$[2].liftsCompared").value(4))
                .andExpect(jsonPath("$[2].liftsImproved").value(3))
                .andExpect(jsonPath("$[2].records").value(2))
                .andExpect(jsonPath("$[2].allOutTested").value(6))
                .andExpect(jsonPath("$[2].allOutSpare").value(1))
                .andExpect(jsonPath("$[2].averageRpe").value(10.0))
                .andExpect(jsonPath("$[0].averageRpe").doesNotHaveJsonPath());
    }

    @Test
    void getWorkout_doneBefore_isHeldAgainstTheLastTime() throws Exception {
        List<String> ids = logged(workout(MONDAY, entry(BENCH, set(80, 10), set(80, 8))),
                workout(MONDAY.plusDays(2), entry(SQUAT, set(100, 5))),
                workout(MONDAY.plusDays(4), entry(BENCH, set(80, 8), set(80, 8), set(80, 8)), entry(ROW, set(60, 10))));
        review(ids.getLast()).andExpect(jsonPath("$.exercises[0].comparison.verdict").value("DOWN"))
                .andExpect(jsonPath("$.exercises[0].comparison.previousDate").value("2026-12-07"))
                // Epley: 80 × (1 + 8/30) and 80 × (1 + 10/30)
                .andExpect(jsonPath("$.exercises[0].comparison.e1rmKg").value(101.33))
                .andExpect(jsonPath("$.exercises[0].comparison.previousE1rmKg").value(106.67))
                .andExpect(jsonPath("$.exercises[0].comparison.changePercent").value(-5.0))
                .andExpect(jsonPath("$.exercises[0].comparison.volumeKg").value(1920.0))
                .andExpect(jsonPath("$.exercises[0].comparison.previousVolumeKg").value(1440.0))
                .andExpect(jsonPath("$.exercises[0].comparison.topSet.reps").value(8))
                .andExpect(jsonPath("$.exercises[0].comparison.previousTopSet.reps").value(10))
                .andExpect(jsonPath("$.exercises[1].comparison.verdict").value("FIRST"))
                .andExpect(jsonPath("$.muscles[0].muscle").value("CHEST"))
                .andExpect(jsonPath("$.muscles[0].sets").value(3.0));
    }

    @Test
    void getWorkout_nothingToSay_leavesItOut() throws Exception {
        String first = logged(workout(MONDAY, entry(BENCH, set(80, 10))),
                workout(MONDAY.plusDays(2), entry(BENCH, set(80, 10)))).getFirst();
        ResultActions review = review(first).andExpect(jsonPath("$.exercises[0].comparison.verdict").value("FIRST"))
                .andExpect(jsonPath("$.exercises[0].records", hasSize(0)));
        // A target is for the next time, and here that already came
        for (String path : List.of("description", "summary.averageRpe", "summary.routine", "exercises[0].notes",
                "exercises[0].nextTarget", "exercises[0].sets[0].rpe", "exercises[0].sets[0].spareReps",
                "exercises[0].comparison.changePercent", "exercises[0].comparison.previousDate",
                "exercises[0].comparison.previousTopSet", "exercises[0].comparison.previousVolumeKg")) {
            review.andExpect(jsonPath("$." + path).doesNotHaveJsonPath());
        }
    }

    @Test
    void deleteWorkout_oneInBetween_changesWhatTheNextIsHeldAgainst() throws Exception {
        List<String> ids = logged(workout(MONDAY, entry(BENCH, set(80, 10))),
                workout(MONDAY.plusDays(2), entry(BENCH, set(90, 10))),
                workout(MONDAY.plusDays(4), entry(BENCH, set(85, 10))));
        review(ids.get(2)).andExpect(jsonPath("$.exercises[0].comparison.verdict").value("DOWN"))
                .andExpect(jsonPath("$.exercises[0].records", hasSize(0)));

        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", ids.get(1)))).andExpect(status().isNoContent());
        review(ids.get(2)).andExpect(jsonPath("$.exercises[0].comparison.verdict").value("UP"))
                .andExpect(jsonPath("$.exercises[0].comparison.previousDate").value("2026-12-07"))
                .andExpect(jsonPath("$.exercises[0].comparison.changePercent").value(6.25))
                .andExpect(jsonPath("$.exercises[0].records[*].kind", contains("HEAVIEST_WEIGHT", "BEST_E1RM")));

        mvc.perform(signedIn(get("/api/v1/workouts/{id}", ids.get(1)))).andExpect(status().isNotFound());
        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", ids.get(1)))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("This workout doesn't exist, or it was removed."));
    }

    @Test
    void getWorkout_ofARoutine_showsItsHistoryUpToThen() throws Exception {
        List<String> ids = logged(push("Push", MONDAY), workout("Legs", MONDAY.plusDays(2), entry(SQUAT, set(100, 5))),
                push("Push", MONDAY.plusDays(7)), push("Push", MONDAY.plusDays(14)),
                push("Morning workout", MONDAY.plusDays(21)), push("Push", MONDAY.plusDays(28)));
        review(ids.get(3)).andExpect(jsonPath("$.summary.routine.name").value("Push"))
                .andExpect(jsonPath("$.summary.routineMatched").value(false))
                .andExpect(jsonPath("$.routineHistory[*].id", contains(ids.get(0), ids.get(2), ids.get(3))));
        // Hevy calls it that when people don't name it, so it goes by the exercises
        review(ids.get(4)).andExpect(jsonPath("$.summary.routine.name").value("Push"))
                .andExpect(jsonPath("$.summary.routineMatched").value(true))
                .andExpect(jsonPath("$.routineHistory[*].id",
                        contains(ids.get(0), ids.get(2), ids.get(3), ids.get(4))));
        review(ids.get(1)).andExpect(jsonPath("$.summary.routine").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.routineHistory[*].id", contains(ids.get(1))));
    }

    private static StoredWorkout push(String title, LocalDate date) {
        return workout(title, date, entry(BENCH, set(80, 10)), entry("Overhead Press (Barbell)", set(50, 10)),
                entry("Chest Fly (Machine)", set(40, 10)));
    }
}
