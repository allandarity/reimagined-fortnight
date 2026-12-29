package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.warmUp;
import static gym.Shorthand.workout;
import static gym.api.generated.model.TrendDto.CLIMBING;
import static gym.api.generated.model.TrendDto.HOLDING;
import static gym.api.generated.model.TrendDto.NEW;
import static gym.api.generated.model.TrendDto.SLIPPING;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import gym.api.generated.model.ExerciseDetailDto;
import gym.api.generated.model.ExerciseDto;
import gym.api.generated.model.ExerciseRefDto;
import gym.api.generated.model.LiftStatusDto;
import gym.api.generated.model.MuscleExerciseDto;
import gym.api.generated.model.MuscleHistoryDto;
import gym.api.generated.model.PersonalRecordDto;
import gym.api.generated.model.PlannedExerciseDto;
import gym.api.generated.model.ReviewedExerciseDto;
import gym.api.generated.model.RoutineOverviewDto;
import gym.api.generated.model.SuggestedExerciseDto;
import gym.api.generated.model.WeekPlanDto;
import gym.api.generated.model.WeekReportDto;
import gym.api.generated.model.WeekTotalsDto;
import gym.api.generated.model.WorkoutReviewDto;
import gym.api.generated.model.WorkoutSummaryDto;
import gym.log.LoggedSet;
import gym.log.SetType;
import gym.log.StoredWorkout;
import gym.shared.Week;
import jakarta.persistence.EntityManagerFactory;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.json.JsonMapper;

class ProgressIT extends IntegrationTest {

    private static final String BENCH = "Bench Press (Barbell)";
    private static final String SQUAT = "Squat (Barbell)";

    @Autowired
    EntityManagerFactory database;
    @Autowired
    JsonMapper json;

    /** A query for every workout is quick when there are two, and slow with the hundreds that people have. */
    @Test
    void getWeek_longLog_takesNoMoreQueriesThanAShortOne() throws Exception {
        imported(FIRST + SECOND);
        long queries = queriesFor("/api/v1/progress/week");
        imported(IntStream.range(1, 28).mapToObj(day -> """
                Pull,"%d Nov 2026, 10:00","%d Nov 2026, 11:00",,Seated Row (Machine),,,0,normal,60,10,,,
                Pull,"%d Nov 2026, 10:00","%d Nov 2026, 11:00",,Exercise %d,,,0,normal,20,10,,,
                """.formatted(day, day, day, day, day)).collect(Collectors.joining()));
        assertThat(queriesFor("/api/v1/progress/week")).isEqualTo(queries);
    }

    private long queriesFor(String path) throws Exception {
        Statistics statistics = database.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        statistics.clear();
        mvc.perform(signedIn(get(path))).andExpect(status().isOk());
        return statistics.getPrepareStatementCount();
    }

    @Test
    void anyRequest_newPerson_getsAnAnswerInsteadOfAnError() throws Exception {
        mvc.perform(signedIn(get("/api/v1/progress/weeks"))).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/progress/week"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.firstWeek").doesNotHaveJsonPath());
        mvc.perform(signedIn(get("/api/v1/progress/muscles"))).andExpect(status().isOk());
        mvc.perform(signedIn(get("/api/v1/progress/lifts"))).andExpect(status().isOk());
        mvc.perform(signedIn(get("/api/v1/body-weights"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.entries", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/steps"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.days", hasSize(0))).andExpect(jsonPath("$.goal").doesNotHaveJsonPath());
        mvc.perform(signedIn(get("/api/v1/goals"))).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.photos", hasSize(0))).andExpect(jsonPath("$.dueOn").doesNotHaveJsonPath());
    }

    @Test
    void getWeek_anyDayInIt_isTheSameWeek() throws Exception {
        // Close to midnight, where a time zone in between would move them to another day
        imported("""
                Late,"6 Dec 2026, 23:30","7 Dec 2026, 00:40",,Squat (Barbell),,,0,normal,100,5,,,
                Early,"7 Dec 2026, 00:50","7 Dec 2026, 02:00",,Squat (Barbell),,,0,normal,100,5,,,
                Last,"13 Dec 2026, 23:30","14 Dec 2026, 00:40",,Squat (Barbell),,,0,normal,100,5,,,
                """);
        for (String day : List.of("", "?start=2026-12-07", "?start=2026-12-09", "?start=2026-12-13")) {
            mvc.perform(signedIn(get("/api/v1/progress/week" + day))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.start").value("2026-12-07"))
                    .andExpect(jsonPath("$.end").value("2026-12-13"))
                    .andExpect(jsonPath("$.workouts[*].title", contains("Early", "Last")));
        }
        mvc.perform(signedIn(get("/api/v1/progress/week?start=2026-12-06"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.start").value("2026-11-30"))
                .andExpect(jsonPath("$.workouts[*].title", contains("Late")))
                .andExpect(jsonPath("$.firstWeek").value("2026-11-30"))
                .andExpect(jsonPath("$.lastWeek").value("2026-12-07"));
    }

    @Test
    void getWeek_fourWeeksBefore_isHeldAgainstThose() throws Exception {
        LoggedSet bench = set(80, 8);
        LoggedSet squat = set(100, 5);
        // There was no training two weeks ago, and five weeks ago is too long ago to count
        imported(workout(MONDAY.minusWeeks(5), entry(BENCH, bench, bench, bench, bench, bench, bench, bench)),
                workout(MONDAY.minusWeeks(4).plusDays(5), entry(SQUAT, squat, squat, squat, squat)),
                workout(MONDAY.minusWeeks(3).plusDays(1), entry(BENCH, bench, bench, bench, bench)),
                workout(MONDAY.minusWeeks(1), entry(BENCH, bench, bench)),
                workout(MONDAY.minusWeeks(1).plusDays(3), entry(SQUAT, squat, squat)),
                workout(MONDAY, entry(BENCH, warmUp(40, 10), bench, bench, bench)),
                workout(MONDAY.plusDays(2), entry(SQUAT, squat, squat)),
                workout(MONDAY.plusDays(4), entry(BENCH, set(80, 10))));
        mvc.perform(signedIn(get("/api/v1/progress/week"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.totals.workouts").value(3))
                .andExpect(jsonPath("$.totals.workingSets").value(6))
                .andExpect(jsonPath("$.totals.reps").value(44))
                .andExpect(jsonPath("$.totals.volumeKg").value(3720.0))
                .andExpect(jsonPath("$.totals.minutes").value(180))
                .andExpect(jsonPath("$.previous.start").value("2026-11-30"))
                .andExpect(jsonPath("$.previous.workingSets").value(4))
                .andExpect(jsonPath("$.previous.volumeKg").value(2280.0))
                .andExpect(jsonPath("$.typical.workouts").value(1.0))
                .andExpect(jsonPath("$.typical.workingSets").value(3.0))
                .andExpect(jsonPath("$.typical.volumeKg").value(1710.0))
                .andExpect(jsonPath("$.typical.minutes").value(60.0))
                .andExpect(jsonPath("$.days[*].date", contains("2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10",
                        "2026-12-11", "2026-12-12", "2026-12-13")))
                .andExpect(jsonPath("$.days[*].workingSets", contains(3, 0, 2, 0, 1, 0, 0)))
                .andExpect(jsonPath("$.days[*].setsSoFar", contains(3, 3, 5, 5, 6, 6, 6)))
                .andExpect(jsonPath("$.days[*].typicalSetsSoFar", contains(0.5, 1.5, 1.5, 2.0, 2.0, 3.0, 3.0)))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'TRICEPS')].sets").value(2.0))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'TRICEPS')].previousSets").value(1.0))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'TRICEPS')].typicalSets").value(0.75));
    }

    @Test
    void listWeeks_weeksWithoutTraining_haveZeros() throws Exception {
        imported(workout(MONDAY.minusWeeks(14), entry(BENCH, set(80, 8))), workout(MONDAY, entry(BENCH, set(80, 8))));
        mvc.perform(signedIn(get("/api/v1/progress/weeks?weeks=15"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].start").value("2026-08-31"))
                .andExpect(jsonPath("$[1].start").value("2026-09-07"))
                .andExpect(jsonPath("$[14].start").value("2026-12-07"))
                .andExpect(jsonPath("$[*].workouts", contains(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1)))
                .andExpect(jsonPath("$[1:14].volumeKg", everyItem(is(0.0))))
                .andExpect(jsonPath("$[1:14].averageRpe", hasSize(0)));

        // However many are asked for, there are none before the first week with a workout
        for (var asked : Map.of("", 12, "?weeks=1", 1, "?weeks=15", 15, "?weeks=260", 15).entrySet()) {
            mvc.perform(signedIn(get("/api/v1/progress/weeks" + asked.getKey()))).andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(asked.getValue())))
                    .andExpect(jsonPath("$[-1].start").value("2026-12-07"));
            mvc.perform(signedIn(get("/api/v1/progress/muscles" + asked.getKey()))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.weeks", hasSize(asked.getValue())))
                    .andExpect(jsonPath("$.rows[0].sets", hasSize(asked.getValue())));
        }
        for (String tooFewOrMany : List.of("?weeks=0", "?weeks=261")) {
            mvc.perform(signedIn(get("/api/v1/progress/weeks" + tooFewOrMany))).andExpect(status().isBadRequest());
            mvc.perform(signedIn(get("/api/v1/progress/muscles" + tooFewOrMany))).andExpect(status().isBadRequest());
        }
    }

    @Test
    void getWeek_outsideTheLog_hasZeros() throws Exception {
        imported(workout(MONDAY, entry(BENCH, set(80, 8, 8), set(80, 8, 9))));
        for (LocalDate start : List.of(MONDAY.minusWeeks(1), MONDAY.plusWeeks(5))) {
            mvc.perform(signedIn(get("/api/v1/progress/week?start=" + start))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.start").value(start.toString()))
                    .andExpect(jsonPath("$.firstWeek").value("2026-12-07"))
                    .andExpect(jsonPath("$.lastWeek").value("2026-12-07"))
                    .andExpect(jsonPath("$.totals.workouts").value(0))
                    .andExpect(jsonPath("$.totals.volumeKg").value(0.0))
                    .andExpect(jsonPath("$.totals.averageRpe").doesNotHaveJsonPath())
                    .andExpect(jsonPath("$.previous.workouts").value(0))
                    .andExpect(jsonPath("$.typical.workouts").value(0.0))
                    .andExpect(jsonPath("$.days", hasSize(7)))
                    .andExpect(jsonPath("$.days[*].setsSoFar", everyItem(is(0))))
                    .andExpect(jsonPath("$.days[*].typicalSetsSoFar", everyItem(is(0.0))))
                    .andExpect(jsonPath("$.workouts", hasSize(0)))
                    .andExpect(jsonPath("$.lifts", hasSize(0)))
                    .andExpect(jsonPath("$.records", hasSize(0)))
                    .andExpect(jsonPath("$.muscles", hasSize(0)));
        }
        // The week that has just begun, before the first workout in it
        mvc.perform(signedIn(get("/api/v1/progress/week?start=" + MONDAY.plusWeeks(1)))).andExpect(status().isOk())
                .andExpect(jsonPath("$.totals.workingSets").value(0))
                .andExpect(jsonPath("$.previous.workingSets").value(2))
                .andExpect(jsonPath("$.typical.workingSets").value(2.0))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'CHEST')].sets").value(0.0))
                .andExpect(jsonPath("$.muscles[?(@.muscle == 'CHEST')].previousSets").value(2.0));
    }

    @Test
    void listLifts_oldExport_countsBackFromItsLastWorkout() throws Exception {
        // An export from years ago has to work as well
        LocalDate last = LocalDate.of(2024, 3, 15);
        imported(workout(last.minusWeeks(6), entry("Deadlift (Barbell)", set(120, 5))),
                workout(last.minusWeeks(6).plusDays(1), entry(SQUAT, set(100, 5))),
                workout(last.minusWeeks(1), entry(BENCH, set(80, 8))),
                workout(last, entry("Pull Up", withoutWeight(8)), entry(BENCH, set(80, 8))));
        mvc.perform(signedIn(get("/api/v1/progress/lifts"))).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].exercise.name", contains(BENCH, SQUAT)))
                .andExpect(jsonPath("$[*].sessions", contains(2, 1)))
                .andExpect(jsonPath("$[*].lastTrained", contains("2024-03-15", "2024-02-03")));
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(jsonPath("$", hasSize(4)));
    }

    @Test
    void getMuscleHistory_fewMusclesTrained_hasARowForAllWithATarget() throws Exception {
        imported(workout(MONDAY.minusWeeks(20), entry("Crunch (Machine)", set(40, 15))),
                workout(MONDAY, entry(BENCH, set(80, 8), set(80, 8), set(80, 8), set(80, 8)),
                        entry("Hammer Curl (Dumbbell)", set(14, 10), set(14, 10))));
        String history = answer(signedIn(get("/api/v1/progress/muscles?weeks=4")));
        // Forearms have no target, and are there because they were trained
        assertThat(JsonPath.<List<String>>read(history, "$.rows[*].muscle")).containsExactlyInAnyOrder("CHEST",
                "SHOULDERS", "TRICEPS", "LATS", "UPPER_BACK", "BICEPS", "ABS", "GLUTES", "QUADS", "HAMSTRINGS", "CALVES",
                "FOREARMS");
        assertThat(JsonPath.<List<String>>read(history, "$.rows[?(@.hasTarget == false)].muscle"))
                .containsExactly("FOREARMS");
        assertThat(row(history, "CHEST")).containsEntry("sets", List.of(0.0, 0.0, 0.0, 4.0))
                .containsEntry("recentSets", 1.0).containsEntry("lastTrained", "2026-12-07");

        Map<String, Object> neverTrained = Map.of("muscle", "CALVES", "hasTarget", true,
                "sets", List.of(0.0, 0.0, 0.0, 0.0), "recentSets", 0.0, "exercises", List.of());
        assertThat(row(history, "CALVES")).isEqualTo(neverTrained);
        assertThat(row(history, "TRICEPS")).as("only ever assisted").containsEntry("recentSets", 0.5)
                .doesNotContainKeys("lastExercise", "lastTrained");
        assertThat(row(history, "ABS")).as("before these weeks").containsEntry("recentSets", 0.0)
                .containsEntry("lastTrained", "2026-07-20").extractingByKey("lastExercise").extracting("name")
                .isEqualTo("Crunch (Machine)");
    }

    private static Map<String, Object> row(String history, String muscle) {
        return JsonPath.<List<Map<String, Object>>>read(history, "$.rows[?(@.muscle == '" + muscle + "')]").getFirst();
    }

    @Test
    void listWeeks_twelveWeeks_addsUpToTheWorkouts() throws Exception {
        imported(twelveWeeks());
        List<WeekTotalsDto> weeks = List.of(read("/api/v1/progress/weeks", WeekTotalsDto[].class));
        List<WorkoutSummaryDto> workouts = List.of(read("/api/v1/workouts", WorkoutSummaryDto[].class));
        List<ExerciseDto> exercises = List.of(read("/api/v1/exercises", ExerciseDto[].class));
        // Worked out by hand, as the pages could also agree on something wrong
        assertThat(weeks).extracting(WeekTotalsDto::getWorkouts).containsExactly(3, 3, 2, 3, 3, 0, 3, 3, 3, 3, 3, 3);
        assertThat(weeks.getLast().getWorkingSets()).isEqualTo(19);
        assertThat(weeks.getLast().getVolumeKg()).isEqualTo(9945.5);
        assertThat(workouts.stream().mapToInt(WorkoutSummaryDto::getWorkingSets).sum()).isEqualTo(205);
        assertThat(workouts.stream().mapToInt(WorkoutSummaryDto::getExercises).sum()).isEqualTo(86);

        assertThat(exercises.stream().mapToInt(ExerciseDto::getWorkingSets).sum()).isEqualTo(205);
        assertThat(exercises.stream().mapToInt(ExerciseDto::getSessions).sum()).isEqualTo(86);
        List<PersonalRecordDto> records = new ArrayList<>();
        for (WeekTotalsDto week : weeks) {
            WeekReportDto report = read("/api/v1/progress/week?start=" + week.getStart(), WeekReportDto.class);
            List<WorkoutSummaryDto> inWeek = workouts.stream()
                    .filter(workout -> Week.of(workout.getStartedAt().toLocalDate()).start().equals(week.getStart()))
                    .toList();
            assertThat(report.getTotals()).isEqualTo(week);
            assertThat(report.getWorkouts()).isEqualTo(inWeek);
            assertThat(week.getWorkouts()).isEqualTo(inWeek.size());
            assertThat(week.getWorkingSets())
                    .isEqualTo(inWeek.stream().mapToInt(WorkoutSummaryDto::getWorkingSets).sum());
            assertThat(week.getVolumeKg()).isEqualTo(inWeek.stream().mapToDouble(WorkoutSummaryDto::getVolumeKg).sum());
            assertThat(week.getMinutes()).isEqualTo(inWeek.stream().mapToInt(WorkoutSummaryDto::getMinutes).sum());
            records.addAll(report.getRecords());
        }
        List<PersonalRecordDto> byExercise = new ArrayList<>();
        for (ExerciseDto exercise : exercises) {
            byExercise.addAll(read("/api/v1/exercises/" + exercise.getId(), ExerciseDetailDto.class).getRecords());
        }
        assertThat(records).isNotEmpty().containsExactlyInAnyOrderElementsOf(byExercise);
    }

    @Test
    void listLifts_twelveWeeks_saysTheSameAsOtherPages() throws Exception {
        imported(twelveWeeks());
        List<LiftStatusDto> lifts = List.of(read("/api/v1/progress/lifts", LiftStatusDto[].class));
        // Worked out by hand, as the pages could also agree on something wrong
        assertThat(lifts).extracting(lift -> lift.getExercise().getName(), LiftStatusDto::getTrend).containsExactly(
                tuple(BENCH, CLIMBING), tuple("Bent Over Row (Barbell)", HOLDING),
                tuple("Overhead Press (Barbell)", HOLDING), tuple(SQUAT, SLIPPING),
                tuple("Bicep Curl (Dumbbell)", HOLDING), tuple("Triceps Pushdown", NEW),
                tuple("Leg Extension (Machine)", NEW), tuple("Leg Press (Machine)", NEW),
                tuple("Hammer Curl (Dumbbell)", NEW));

        for (LiftStatusDto lift : lifts) {
            var exercise = read("/api/v1/exercises/" + lift.getExercise().getId(), ExerciseDetailDto.class);
            assertThat(exercise.getStatus()).isEqualTo(lift);
            assertThat(exercise.getSessions().getLast().getVolumeKg()).isEqualTo(lift.getVolume().getLastSessionKg());
            var lastWorkout = read("/api/v1/workouts/" + exercise.getSessions().getLast().getWorkoutId(),
                    WorkoutReviewDto.class);
            assertThat(lastWorkout.getExercises()).filteredOn(ReviewedExerciseDto::getExercise, lift.getExercise())
                    .extracting(ReviewedExerciseDto::getNextTarget).containsExactly(lift.getNextTarget());
        }

        Map<ExerciseRefDto, LiftStatusDto> byExercise = lifts.stream()
                .collect(Collectors.toMap(LiftStatusDto::getExercise, Function.identity()));
        List<PlannedExerciseDto> planned = read("/api/v1/routines", RoutineOverviewDto.class).getRoutines().stream()
                .flatMap(routine -> routine.getExercises().stream())
                .filter(plan -> byExercise.containsKey(plan.getExercise())).toList();
        assertThat(planned).as("all but the leg press, which made way for the leg extension").hasSize(8)
                .allSatisfy(plan -> {
                    LiftStatusDto lift = byExercise.get(plan.getExercise());
                    assertThat(plan.getTrend()).isEqualTo(lift.getTrend());
                    assertThat(plan.getChangePercent()).isEqualTo(lift.getChangePercent());
                    assertThat(plan.getVolume()).isEqualTo(lift.getVolume());
                    assertThat(plan.getNextTarget()).isEqualTo(lift.getNextTarget());
                });

        List<SuggestedExerciseDto> nextWeek = read("/api/v1/routines/next-week", WeekPlanDto.class).getWorkouts()
                .stream().flatMap(workout -> workout.getExercises().stream())
                .filter(suggested -> byExercise.containsKey(suggested.getExercise())).toList();
        assertThat(nextWeek).isNotEmpty().allSatisfy(suggested -> assertThat(suggested.getNextTarget())
                .isEqualTo(byExercise.get(suggested.getExercise()).getNextTarget()));

        List<MuscleExerciseDto> byMuscle = read("/api/v1/progress/muscles", MuscleHistoryDto.class).getRows().stream()
                .flatMap(row -> row.getExercises().stream())
                .filter(trained -> byExercise.containsKey(trained.getExercise())).toList();
        assertThat(byMuscle).isNotEmpty().allSatisfy(trained -> {
            assertThat(trained.getTrend()).isEqualTo(byExercise.get(trained.getExercise()).getTrend());
            assertThat(trained.getChangePercent()).isEqualTo(byExercise.get(trained.getExercise()).getChangePercent());
        });
    }

    /**
     * Three routines with what also happens: a week off, a workout that was skipped, exercises that take the place of
     * others, and one that is done again at the end of the workout.
     */
    private static List<StoredWorkout> twelveWeeks() {
        return Stream.of(0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11).flatMap(week -> {
            LocalDate monday = MONDAY.minusWeeks(11 - week);
            double bench = 70 + 2.5 * (week / 2);
            double squat = week < 7 ? 100 : 90;
            StoredWorkout push = workout("Push", monday,
                    entry(BENCH, warmUp(40, 10), set(bench, 8), set(bench, 8), set(bench, 7)),
                    entry("Overhead Press (Barbell)", set(45, 8), set(45, 8), set(45, 7)),
                    entry(week < 4 ? "Cable Fly" : "Triceps Pushdown", set(25, 14), set(25, 13)),
                    entry(BENCH, set(50, 15)));
            StoredWorkout pull = workout("Pull", monday.plusDays(2), entry("Pull Up", withoutWeight(8)),
                    entry("Bent Over Row (Barbell)", set(60, 10), set(60, 10), set(60, 9)),
                    entry(week < 9 ? "Bicep Curl (Dumbbell)" : "Hammer Curl (Dumbbell)", set(14, 12), set(14, 10)));
            StoredWorkout legs = workout("Legs", monday.plusDays(4),
                    entry(SQUAT, warmUp(60, 5), set(squat, 5), set(squat, 5)),
                    entry(week < 7 ? "Leg Press (Machine)" : "Leg Extension (Machine)", set(120, 12), set(120, 10)));
            return week == 2 ? Stream.of(push, pull) : Stream.of(push, pull, legs);
        }).toList();
    }

    private static LoggedSet withoutWeight(int reps) {
        return new LoggedSet(SetType.NORMAL, null, reps, null, null, null);
    }

    private <T> T read(String path, Class<T> type) throws Exception {
        return json.readValue(answer(signedIn(get(path))), type);
    }
}
