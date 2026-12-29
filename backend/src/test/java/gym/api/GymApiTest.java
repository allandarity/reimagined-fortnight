package gym.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.sun.net.httpserver.HttpServer;
import jakarta.persistence.EntityManagerFactory;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Every test is a new user, so they don't get in each other's way. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class GymApiTest {

    private static final String HEADER = "title,start_time,end_time,description,exercise_title,superset_id,"
            + "exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\n";
    private static final String FIRST = """
            Push,"7 Dec 2026, 10:00","7 Dec 2026, 11:00",,Bench Press (Barbell),,,0,normal,80,10,,,8
            Push,"7 Dec 2026, 10:00","7 Dec 2026, 11:00",,Bench Press (Barbell),,,1,normal,80,8,,,9
            """;
    private static final String SECOND = """
            Push,"14 Dec 2026, 10:00","14 Dec 2026, 11:00",,Bench Press (Barbell),,,0,normal,80,12,,,8
            Push,"14 Dec 2026, 10:00","14 Dec 2026, 11:00",,Treadmill,,,0,normal,,,2.5,900,
            """;

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18-alpine");

    /** What Keycloak signs its tokens with. */
    private static RSAKey key;

    /** Stands in for Keycloak, which the api only asks for this key. */
    @DynamicPropertySource
    static void keycloak(DynamicPropertyRegistry registry) throws Exception {
        key = new RSAKeyGenerator(2048).generate();
        byte[] keys = new JWKSet(key.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/", exchange -> {
            exchange.sendResponseHeaders(200, keys.length);
            exchange.getResponseBody().write(keys);
            exchange.close();
        });
        server.start();
        registry.add("KEYCLOAK_URL", () -> "http://localhost:" + server.getAddress().getPort());
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    EntityManagerFactory database;
    @Autowired
    JdbcClient jdbc;
    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}")
    String issuer;

    private final String user = UUID.randomUUID().toString();

    private <T extends MockHttpServletRequestBuilder> MockHttpServletRequestBuilder signedIn(T request) {
        return request.with(jwt().jwt(token -> token.subject(user)));
    }

    private MockMultipartHttpServletRequestBuilder upload(String csv) {
        var file = new MockMultipartFile("file", "workouts.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));
        return (MockMultipartHttpServletRequestBuilder) multipart("/api/v1/imports").file(file)
                .with(jwt().jwt(token -> token.subject(user)));
    }

    private String imported(String csv) throws Exception {
        return mvc.perform(upload(HEADER + csv)).andExpect(status().isCreated()).andReturn().getResponse()
                .getContentAsString();
    }

    @Test
    void anyRequest_withoutSigningIn_isUnauthorized() throws Exception {
        mvc.perform(get("/api/v1/exercises")).andExpect(status().isUnauthorized());
        mvc.perform(multipart("/api/v1/imports").file("file", new byte[0])).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    /** The other tests sign in with jwt(), which skips every check of a real token. */
    @Test
    void anyRequest_tokenForAnotherApi_isUnauthorized() throws Exception {
        mvc.perform(get("/api/v1/friends").header("Authorization", token("gym-api"))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/friends").header("Authorization", token("account"))).andExpect(status().isUnauthorized());
    }

    private String token(String audience) {
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(issuer).audience(List.of(audience)).subject(user)
                .expiresAt(Instant.now().plusSeconds(60)).build();
        return "Bearer " + new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(key)))
                .encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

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
    void importWorkouts_sameFileAgain_changesNothing() throws Exception {
        String first = imported(FIRST + SECOND);
        String again = imported(FIRST + SECOND);
        assertThat(JsonPath.<Integer>read(again, "$.summary.workoutsAdded")).isZero();
        assertThat(JsonPath.<Integer>read(again, "$.summary.workoutsUpdated")).isZero();
        assertThat(JsonPath.<Integer>read(again, "$.summary.workoutsUnchanged")).isEqualTo(2);
        assertThat(JsonPath.<String>read(again, "$.latestWorkoutId"))
                .isEqualTo(JsonPath.read(first, "$.latestWorkoutId"));
        mvc.perform(signedIn(get("/api/v1/imports"))).andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].workoutsUnchanged").value(2));
    }

    @Test
    void importWorkouts_workoutEditedInHevy_replacesIt() throws Exception {
        imported(FIRST);
        String result = imported(FIRST.replace("80,10", "85,10") + SECOND);
        assertThat(JsonPath.<Integer>read(result, "$.summary.workoutsUpdated")).isEqualTo(1);
        assertThat(JsonPath.<Integer>read(result, "$.summary.workoutsAdded")).isEqualTo(1);
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(jsonPath("$[0].heaviestKg").value(85.0))
                .andExpect(jsonPath("$[0].workingSets").value(3));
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

    @SafeVarargs
    private static <T> List<T> atOnce(Callable<T>... tasks) throws Exception {
        List<T> results = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(tasks.length)) {
            for (Future<T> result : threads.invokeAll(List.of(tasks))) {
                results.add(result.get());
            }
        }
        return results;
    }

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
    void importWorkouts_unreadableRow_reportsWhereItIs() throws Exception {
        String result = imported(FIRST + "Push,yesterday,today,,Curl,,,0,normal,20,10,,,\n");
        assertThat(JsonPath.<Integer>read(result, "$.summary.rowsRejected")).isEqualTo(1);
        assertThat(JsonPath.<Integer>read(result, "$.rejectedRows[0].line")).isEqualTo(4);
    }

    @Test
    void importWorkouts_notAnExport_explainsWhatIsWrong() throws Exception {
        mvc.perform(upload("a,b\n1,2\n")).andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail", containsString("doesn't look like a Hevy workout export")));
    }

    @Test
    void anyRequest_invalidValue_explainsWhatIsWrong() throws Exception {
        mvc.perform(signedIn(put("/api/v1/body-weights/2026-12-16")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": 5}")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail")
                        .value("Check what you filled in: weightKg must be greater than or equal to 20."));
        mvc.perform(signedIn(get("/api/v1/progress/weeks").param("weeks", "0"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Check the address: weeks must be greater than or equal to 1."));
        mvc.perform(signedIn(get("/api/v1/workouts/f3a1"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Check the address: \"f3a1\" is no valid id."));
    }

    /** Java takes such dates and the contract doesn't. */
    @Test
    void anyRequest_yearWithoutFourDigits_isRefused() throws Exception {
        for (String date : List.of("0000-01-01", "-5000-01-01", "+10000-01-01", "+999999999-12-31")) {
            mvc.perform(signedIn(put("/api/v1/body-weights/{date}", date)).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"weightKg\": 80}")).andExpect(status().isBadRequest());
            mvc.perform(signedIn(get("/api/v1/progress/week").param("start", date))).andExpect(status().isBadRequest());
        }
    }

    @Test
    void getWorkout_ofSomeoneElse_isNotFound() throws Exception {
        String workout = JsonPath.read(imported(FIRST), "$.latestWorkoutId");
        var stranger = jwt().jwt(token -> token.subject(UUID.randomUUID().toString()));
        mvc.perform(get("/api/v1/exercises").with(stranger)).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/v1/workouts/{id}", workout).with(stranger)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/workouts/{id}", workout).with(stranger)).andExpect(status().isNotFound());
        mvc.perform(signedIn(get("/api/v1/workouts/{id}", workout))).andExpect(status().isOk());
    }

    private static final String[] TRAINING = {"/api/v1/progress/week", "/api/v1/progress/weeks", "/api/v1/progress/muscles",
        "/api/v1/progress/lifts", "/api/v1/exercises", "/api/v1/workouts", "/api/v1/routines",
        "/api/v1/routines/next-week", "/api/v1/steps", "/api/v1/goals"};

    private static JwtRequestPostProcessor person(String id, String name) {
        return jwt().jwt(token -> token.subject(id).claim("name", name));
    }

    private String invite() throws Exception {
        return invite(person(user, "Alex"));
    }

    private String invite(JwtRequestPostProcessor from) throws Exception {
        return JsonPath.read(mvc.perform(post("/api/v1/friend-invites").with(from)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.token");
    }

    @Test
    void acceptInvite_newFriend_seesTrainingUntilRemoved() throws Exception {
        String workout = JsonPath.read(imported(FIRST), "$.latestWorkoutId");
        String friendId = UUID.randomUUID().toString();
        var friend = person(friendId, "Sam");
        for (String path : TRAINING) {
            mvc.perform(get(path).param("person", user).with(friend)).andExpect(status().isNotFound());
        }

        String token = invite();
        mvc.perform(get("/api/v1/friend-invites/{token}", token).with(friend)).andExpect(jsonPath("$.from").value("Alex"))
                .andExpect(jsonPath("$.own").value(false));
        // An invite alone shows nothing yet
        mvc.perform(get("/api/v1/workouts").param("person", user).with(friend)).andExpect(status().isNotFound());

        mvc.perform(post("/api/v1/friend-invites/{token}", token).with(friend)).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(user)).andExpect(jsonPath("$.name").value("Alex"));
        for (String path : TRAINING) {
            mvc.perform(get(path).param("person", user).with(friend)).andExpect(status().isOk());
        }
        mvc.perform(get("/api/v1/workouts/{id}", workout).param("person", user).with(friend)).andExpect(status().isOk());
        mvc.perform(signedIn(get("/api/v1/friends"))).andExpect(jsonPath("$[0].name").value("Sam"));
        // Looking is all a friend can do
        mvc.perform(delete("/api/v1/workouts/{id}", workout).param("person", user).with(friend))
                .andExpect(status().isNotFound());

        mvc.perform(signedIn(delete("/api/v1/friends/{id}", friendId))).andExpect(status().isNoContent());
        for (String path : TRAINING) {
            mvc.perform(get(path).param("person", user).with(friend)).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/v1/friends").with(friend)).andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(signedIn(delete("/api/v1/friends/{id}", friendId))).andExpect(status().isNotFound());
    }

    @Test
    void acceptInvite_usedBeforeOrYourOwn_isRefused() throws Exception {
        String token = invite();
        mvc.perform(post("/api/v1/friend-invites/{token}", token).with(person(user, "Alex")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/friend-invites/{token}", token).with(person(UUID.randomUUID().toString(), "Sam")))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/friend-invites/{token}", token).with(person(UUID.randomUUID().toString(), "Kim")))
                .andExpect(status().isNotFound());

        String wanted = invite();
        assertThat(atOnce(() -> accepting(wanted, "Kim"), () -> accepting(wanted, "Max")))
                .as("two people at the same moment").containsExactlyInAnyOrder(200, 404);

        String withdrawn = invite();
        mvc.perform(delete("/api/v1/friend-invites/{token}", withdrawn).with(person(UUID.randomUUID().toString(), "Kim")))
                .andExpect(status().isNotFound());
        mvc.perform(signedIn(delete("/api/v1/friend-invites/{token}", withdrawn))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/friend-invites"))).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void createInvite_twiceAtTheSameMoment_createsTwo() throws Exception {
        assertThat(atOnce(this::invite, this::invite)).doesNotHaveDuplicates();
    }

    @Test
    void acceptInvite_eachOthersAtTheSameMoment_makesThemFriends() throws Exception {
        var alex = person(user, "Alex");
        var sam = person(UUID.randomUUID().toString(), "Sam");
        String fromAlex = invite(alex);
        String fromSam = invite(sam);
        assertThat(atOnce(() -> accepting(fromSam, alex), () -> accepting(fromAlex, sam))).contains(200)
                .isSubsetOf(200, 409);
        mvc.perform(get("/api/v1/friends").with(alex)).andExpect(jsonPath("$[*].name", contains("Sam")));
        mvc.perform(get("/api/v1/friends").with(sam)).andExpect(jsonPath("$[*].name", contains("Alex")));
    }

    @Test
    void acceptInvite_expired_isNotFound() throws Exception {
        String token = invite();
        jdbc.sql("UPDATE friend_invite SET expires_at = now() - interval '1 second' WHERE token = ?").param(token).update();
        mvc.perform(signedIn(get("/api/v1/friend-invites"))).andExpect(jsonPath("$", hasSize(0)));
        assertThat(accepting(token, "Sam")).isEqualTo(404);
        invite();
        assertThat(jdbc.sql("SELECT count(*) FROM friend_invite WHERE token = ?").param(token).query(Integer.class).single())
                .as("cleaned up with the next invite").isZero();
    }

    private int accepting(String token, String name) throws Exception {
        return accepting(token, person(UUID.randomUUID().toString(), name));
    }

    private int accepting(String token, JwtRequestPostProcessor by) throws Exception {
        return mvc.perform(post("/api/v1/friend-invites/{token}", token).with(by)).andReturn().getResponse().getStatus();
    }

    @Test
    void createRoutine_changedAndDeletedLater_countsUntilThen() throws Exception {
        String exercise = JsonPath.read(imported(FIRST + SECOND), "$.newExercises[0].id");
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(0)));

        String plan = "{\"name\": \"push\", \"exercises\": [{\"exerciseId\": \"%s\", \"sets\": %d}]}";
        String created = mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON)
                .content(plan.formatted(exercise, 3))).andExpect(status().isCreated()).andReturn().getResponse()
                .getContentAsString();
        String id = JsonPath.read(created, "$.id");
        // Workouts with the same name count right away
        mvc.perform(signedIn(get("/api/v1/routines/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.routine.saved").value(true))
                .andExpect(jsonPath("$.routine.exercises[0].sets").value(3))
                .andExpect(jsonPath("$.routine.exercises[0].nextTarget.weightKg").value(82.5))
                .andExpect(jsonPath("$.workouts", hasSize(2)));
        mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON)
                .content(plan.formatted(exercise, 3))).andExpect(status().isBadRequest());
        // As in an export, a character that can't be stored doesn't count
        mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON)
                        .content(plan.formatted(exercise, 3).replace("push", "Pu\\u0000sh"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("You already have a routine called Push."));

        mvc.perform(signedIn(put("/api/v1/routines/{id}", id)).contentType(MediaType.APPLICATION_JSON)
                .content(plan.formatted(exercise, 5))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.nextId").value(id))
                .andExpect(jsonPath("$.routines[0].exercises[0].sets").value(5));
        mvc.perform(signedIn(put("/api/v1/routines/{id}", id)).contentType(MediaType.APPLICATION_JSON)
                .content(plan.formatted(UUID.randomUUID(), 5))).andExpect(status().isNotFound());

        mvc.perform(signedIn(delete("/api/v1/routines/{id}", id))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(2)));
    }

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
    void createRoutine_withoutANameOrWithABadExercise_isRefused() throws Exception {
        String line = "{\"exerciseId\": \"%s\", \"sets\": 3}"
                .formatted(JsonPath.<String>read(imported(FIRST), "$.newExercises[0].id"));
        String plan = "{\"name\": \"%s\", \"exercises\": [%s]}";
        for (String refused : List.of(plan.formatted("  ", line), plan.formatted("Push", line + "," + line),
                plan.formatted("Push", ""), plan.formatted("Push", "null"))) {
            mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON).content(refused))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(signedIn(get("/api/v1/routines"))).andExpect(jsonPath("$.routines", hasSize(0)));
        mvc.perform(signedIn(put("/api/v1/routines/{id}", UUID.randomUUID())).contentType(MediaType.APPLICATION_JSON)
                .content(plan.formatted("Push", line))).andExpect(status().isNotFound());
        mvc.perform(signedIn(delete("/api/v1/routines/{id}", UUID.randomUUID()))).andExpect(status().isNotFound());
    }

    @Test
    void updateExerciseSettings_musclesAndRepRange_areUsedFromThenOn() throws Exception {
        String id = JsonPath.read(imported(FIRST), "$.newExercises[0].id");
        mvc.perform(signedIn(put("/api/v1/exercises/{id}", id)).contentType(MediaType.APPLICATION_JSON).content("""
                {"primaryMuscle": "TRICEPS", "secondaryMuscles": ["CHEST"], "repRange": {"min": 5, "max": 8}}
                """)).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id))).andExpect(status().isOk())
                .andExpect(jsonPath("$.exercise.primaryMuscle").value("TRICEPS"))
                .andExpect(jsonPath("$.exercise.customMuscles").value(true))
                .andExpect(jsonPath("$.status.nextTarget.customRange").value(true))
                .andExpect(jsonPath("$.status.nextTarget.reason").value("TOP_OF_RANGE"));
        mvc.perform(signedIn(put("/api/v1/exercises/{id}", id)).contentType(MediaType.APPLICATION_JSON).content("""
                {"primaryMuscle": "TRICEPS", "secondaryMuscles": [], "repRange": {"min": 8, "max": 5}}
                """)).andExpect(status().isBadRequest());
    }

    @Test
    void updateExerciseSettings_onlyARepRange_leavesTheMusclesToTheGuess() throws Exception {
        String id = JsonPath.read(imported(FIRST), "$.newExercises[0].id");
        mvc.perform(signedIn(put("/api/v1/exercises/{id}", id)).contentType(MediaType.APPLICATION_JSON).content("""
                {"primaryMuscle": "CHEST", "secondaryMuscles": ["TRICEPS", "SHOULDERS"], "repRange": {"min": 5, "max": 8}}
                """)).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/exercises/{id}", id)))
                .andExpect(jsonPath("$.exercise.customMuscles").value(false))
                .andExpect(jsonPath("$.exercise.customRepRange.max").value(8));
    }

    @Test
    void getNextWeek_todayWhereSomeoneIs_decidesWhenItStarts() throws Exception {
        imported(FIRST + SECOND + SECOND.replace("14 Dec", "16 Dec"));
        for (String[] days : new String[][] {{"2026-12-20", "2026-12-21"}, {"2026-12-21", "2026-12-28"}}) {
            mvc.perform(signedIn(get("/api/v1/routines/next-week").param("today", days[0]))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.start").value(days[1]));
        }
    }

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
    void deleteWorkout_latestWorkout_noLongerCounts() throws Exception {
        String latest = JsonPath.read(imported(FIRST + SECOND), "$.latestWorkoutId");
        mvc.perform(signedIn(delete("/api/v1/workouts/{id}", latest))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/workouts"))).andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(signedIn(get("/api/v1/exercises"))).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void recordBodyWeight_twiceOnADay_keepsTheLast() throws Exception {
        for (String weight : new String[] {"82.4", "81.9"}) {
            mvc.perform(signedIn(put("/api/v1/body-weights/2026-12-20")).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"weightKg\": " + weight + "}")).andExpect(status().isNoContent());
        }
        mvc.perform(signedIn(get("/api/v1/body-weights"))).andExpect(jsonPath("$.entries", hasSize(1)))
                .andExpect(jsonPath("$.entries[0].weightKg").value(81.9));
        mvc.perform(signedIn(delete("/api/v1/body-weights/2026-12-20"))).andExpect(status().isNoContent());
        mvc.perform(signedIn(delete("/api/v1/body-weights/2026-12-20"))).andExpect(status().isNotFound());
    }

    private void putSteps(String path, String body, int status) throws Exception {
        mvc.perform(signedIn(put("/api/v1/steps/" + path)).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(status));
    }

    @Test
    void setStepGoal_laterThanSomeDays_leavesWhatThoseReached() throws Exception {
        putSteps("2026-12-18", "{\"steps\": 100}", 204);
        putSteps("2026-12-18", "{\"steps\": 8000}", 204);
        putSteps("2026-12-20", "{\"steps\": 8000}", 204);
        mvc.perform(signedIn(get("/api/v1/steps"))).andExpect(jsonPath("$.days", hasSize(2)))
                .andExpect(jsonPath("$.days[0].reached").doesNotHaveJsonPath());

        putSteps("goal", "{\"steps\": 7000, \"startsOn\": \"2026-12-18\"}", 204);
        putSteps("goal", "{\"steps\": 12000, \"startsOn\": \"2026-12-21\"}", 204);
        // From this day on, so also instead of the one that would start later
        putSteps("goal", "{\"steps\": 9000, \"startsOn\": \"2026-12-20\"}", 204);
        mvc.perform(signedIn(get("/api/v1/steps"))).andExpect(jsonPath("$.goal").value(9000))
                .andExpect(jsonPath("$.days[*].goal", contains(7000, 9000)))
                .andExpect(jsonPath("$.days[*].reached", contains(true, false)));

        putSteps("2026-12-18", "{\"steps\": -1}", 400);
        putSteps("goal", "{\"steps\": 0, \"startsOn\": \"2026-12-20\"}", 400);
        mvc.perform(signedIn(delete("/api/v1/steps/2026-12-18"))).andExpect(status().isNoContent());
        mvc.perform(signedIn(delete("/api/v1/steps/2026-12-18"))).andExpect(status().isNotFound());
    }

    private MockHttpServletRequestBuilder goal(String body) {
        return signedIn(post("/api/v1/goals")).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    void setGoal_twiceForAPeriod_keepsTheLastForItsOwner() throws Exception {
        String bench = JsonPath.read(imported(FIRST + SECOND), "$.newExercises[0].id");
        String goal = "{\"exerciseId\": \"%s\", \"weightKg\": %s, \"reps\": 5, \"months\": 3, \"startsOn\": \"2026-12-08\"}";
        for (String weight : new String[] {"100", "90"}) {
            mvc.perform(goal(goal.formatted(bench, weight))).andExpect(status().isNoContent());
            mvc.perform(goal("{\"weightKg\": %s, \"months\": 12, \"startsOn\": \"2026-12-08\"}".formatted(weight)))
                    .andExpect(status().isNoContent());
        }
        String goals = mvc.perform(signedIn(get("/api/v1/goals"))).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].exercise.name").value("Bench Press (Barbell)"))
                .andExpect(jsonPath("$[0].dueOn").value("2027-03-08"))
                .andExpect(jsonPath("$[0].targetKg").value(105.0))
                .andExpect(jsonPath("$[0].startKg").value(106.67))
                .andExpect(jsonPath("$[0].currentKg").value(112.0))
                .andExpect(jsonPath("$[0].reachedOn").doesNotHaveJsonPath())
                .andExpect(jsonPath("$[1].weightKg").value(90.0))
                .andExpect(jsonPath("$[1].exercise").doesNotHaveJsonPath())
                .andExpect(jsonPath("$[1].startKg").doesNotHaveJsonPath())
                .andReturn().getResponse().getContentAsString();

        mvc.perform(goal(goal.formatted(bench, "90").replace("3,", "4,"))).andExpect(status().isBadRequest());
        mvc.perform(goal(goal.formatted(bench, "90").replace("\"reps\": 5,", ""))).andExpect(status().isBadRequest());
        mvc.perform(goal(goal.formatted(UUID.randomUUID(), "90"))).andExpect(status().isNotFound());
        String id = JsonPath.read(goals, "$[0].id");
        mvc.perform(delete("/api/v1/goals/{id}", id).with(person(UUID.randomUUID().toString(), "Sam")))
                .andExpect(status().isNotFound());
        mvc.perform(signedIn(delete("/api/v1/goals/{id}", id))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/goals"))).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void getGoals_ofAFriend_leavesOutBodyWeight() throws Exception {
        String bench = JsonPath.read(imported(FIRST), "$.newExercises[0].id");
        mvc.perform(goal("{\"exerciseId\": \"%s\", \"weightKg\": 100, \"reps\": 5, \"months\": 3, \"startsOn\": \"2026-12-08\"}"
                .formatted(bench))).andExpect(status().isNoContent());
        mvc.perform(goal("{\"weightKg\": 80, \"months\": 3, \"startsOn\": \"2026-12-08\"}")).andExpect(status().isNoContent());
        mvc.perform(signedIn(put("/api/v1/body-weights/2026-12-20")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": 82.4}")).andExpect(status().isNoContent());

        var friend = person(UUID.randomUUID().toString(), "Sam");
        mvc.perform(post("/api/v1/friend-invites/{token}", invite()).with(friend)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/goals").param("person", user).with(friend)).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].exercise.name").value("Bench Press (Barbell)"))
                .andExpect(jsonPath("$[0].currentKg").value(106.67));
        mvc.perform(get("/api/v1/body-weights").param("person", user).with(friend))
                .andExpect(jsonPath("$.entries", hasSize(0)));
        mvc.perform(signedIn(get("/api/v1/goals"))).andExpect(jsonPath("$", hasSize(2)));
    }

    private MockMultipartHttpServletRequestBuilder photo(String day, byte[] full, byte[] small) {
        return (MockMultipartHttpServletRequestBuilder) multipart(HttpMethod.PUT, "/api/v1/photos/" + day)
                .file(new MockMultipartFile("full", "full.jpg", "image/jpeg", full))
                .file(new MockMultipartFile("small", "small.jpg", "image/jpeg", small))
                .with(jwt().jwt(token -> token.subject(user)));
    }

    private static byte[] jpeg(int content) {
        return new byte[] {(byte) 0xff, (byte) 0xd8, (byte) 0xff, (byte) content};
    }

    @Test
    void savePhoto_sameDayAndPoseAgain_keepsTheLastWithTheWeightOfThatDay() throws Exception {
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        mvc.perform(photo("2026-12-16/FRONT", jpeg(3), jpeg(4))).andExpect(status().isNoContent());
        mvc.perform(photo("2026-12-09/BACK", jpeg(5), jpeg(6))).andExpect(status().isNoContent());
        mvc.perform(signedIn(put("/api/v1/body-weights/2026-12-16")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": 81.9}")).andExpect(status().isNoContent());

        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photos[*].date",
                        contains("2026-12-09", "2026-12-16")))
                .andExpect(jsonPath("$.photos[0].weightKg").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.photos[1].weightKg").value(81.9))
                .andExpect(jsonPath("$.photos[1].weekWeightKg").value(81.9))
                .andExpect(jsonPath("$.dueOn").value("2026-12-23"));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT"))).andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG)).andExpect(content().bytes(jpeg(3)));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT").param("size", "SMALL")))
                .andExpect(content().bytes(jpeg(4)));

        mvc.perform(signedIn(delete("/api/v1/photos/2026-12-16/FRONT"))).andExpect(status().isNoContent());
        mvc.perform(signedIn(delete("/api/v1/photos/2026-12-16/FRONT"))).andExpect(status().isNotFound());
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photos", hasSize(1)));
    }

    @Test
    void setPhotoDay_anotherDay_changesWhenPhotosAreDue() throws Exception {
        // A Wednesday
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        mvc.perform(photoDay("{\"day\": \"MONDAY\"}")).andExpect(status().isNoContent());
        mvc.perform(photoDay("{\"day\": \"SUNDAY\"}")).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photoDay").value("SUNDAY"))
                .andExpect(jsonPath("$.dueOn").value("2026-12-20"));

        mvc.perform(photoDay("{}")).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photoDay").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.dueOn").value("2026-12-23"));
        mvc.perform(photoDay("{\"day\": \"SOMEDAY\"}")).andExpect(status().isBadRequest());
    }

    private MockHttpServletRequestBuilder photoDay(String body) {
        return signedIn(put("/api/v1/photos/day")).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    void savePhoto_anythingButAPhoto_isRefusedAndFriendsSeeNone() throws Exception {
        mvc.perform(photo("2026-12-16/FRONT", "<script>".getBytes(StandardCharsets.UTF_8), jpeg(2)))
                .andExpect(status().isBadRequest());
        mvc.perform(photo("2026-12-16/SIDEWAYS", jpeg(1), jpeg(2))).andExpect(status().isBadRequest());
        mvc.perform(photo("2026-12-16/SIDE", jpeg(1), jpeg(2))).andExpect(status().isNoContent());

        // Friends see all training of each other, but never this
        var friend = person(UUID.randomUUID().toString(), "Sam");
        mvc.perform(post("/api/v1/friend-invites/{token}", invite()).with(friend)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/steps").param("person", user).with(friend)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/photos").param("person", user).with(friend))
                .andExpect(jsonPath("$.photos", hasSize(0)));
        mvc.perform(get("/api/v1/photos/2026-12-16/SIDE").param("person", user).with(friend))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/photos/2026-12-16/SIDE")).andExpect(status().isUnauthorized());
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
}
