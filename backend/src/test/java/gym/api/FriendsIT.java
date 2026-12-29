package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

class FriendsIT extends IntegrationTest {

    @Autowired
    JdbcClient jdbc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping endpoints;

    @Test
    void acceptInvite_newFriend_seesTrainingUntilRemoved() throws Exception {
        String workout = JsonPath.read(imported(FIRST), "$.latestWorkoutId");
        String friendId = UUID.randomUUID().toString();
        var friend = person(friendId, "Sam");
        String token = invite();
        mvc.perform(get("/api/v1/friend-invites/{token}", token).with(friend)).andExpect(jsonPath("$.from").value("Alex"))
                .andExpect(jsonPath("$.own").value(false));
        // An invite alone shows nothing yet
        mvc.perform(get("/api/v1/workouts").param("person", user).with(friend)).andExpect(status().isNotFound());

        mvc.perform(post("/api/v1/friend-invites/{token}", token).with(friend)).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(user)).andExpect(jsonPath("$.name").value("Alex"));
        mvc.perform(get("/api/v1/workouts/{id}", workout).param("person", user).with(friend)).andExpect(status().isOk());
        mvc.perform(signedIn(get("/api/v1/friends"))).andExpect(jsonPath("$[0].name").value("Sam"));
        // Looking is all a friend can do
        mvc.perform(delete("/api/v1/workouts/{id}", workout).param("person", user).with(friend))
                .andExpect(status().isNotFound());

        mvc.perform(signedIn(delete("/api/v1/friends/{id}", friendId))).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/workouts").param("person", user).with(friend)).andExpect(status().isNotFound());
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
        mvc.perform(signedIn(get("/api/v1/friend-invites/{token}", token))).andExpect(status().isNotFound());
        assertThat(accepting(token, "Sam")).isEqualTo(404);
        invite();
        assertThat(jdbc.sql("SELECT count(*) FROM friend_invite WHERE token = ?").param(token).query(Integer.class).single())
                .as("cleaned up with the next invite").isZero();
    }

    @Test
    void anyRequest_withAPerson_isOnlyForFriendsUntilOneOfThemStops() throws Exception {
        var alex = person(user, "Alex");
        String samId = UUID.randomUUID().toString();
        var sam = person(samId, "Sam");
        List<String> training = addressesOf(logged(alex, "Bench Press (Barbell)", 80));
        allAnswer(200, training, alex);
        allAnswer(404, training, sam);

        befriend(alex, sam);
        allAnswer(200, training, sam);
        mvc.perform(delete("/api/v1/friends/{id}", samId).with(alex)).andExpect(status().isNoContent());
        allAnswer(404, training, sam);

        befriend(alex, sam);
        allAnswer(200, training, sam);
        mvc.perform(delete("/api/v1/friends/{id}", user).with(sam)).andExpect(status().isNoContent());
        allAnswer(404, training, sam);
    }

    @Test
    void anyRequest_ofAFriend_showsTheirTrainingAndNotYourOwn() throws Exception {
        var alex = person(user, "Alex");
        var sam = person(UUID.randomUUID().toString(), "Sam");
        List<String> training = addressesOf(logged(alex, "Bench Press (Barbell)", 80));
        logged(sam, "Squat (Barbell)", 100);
        befriend(alex, sam);
        for (String path : training) {
            assertThat(seen(get(path).param("person", user).with(sam))).as(path).isEqualTo(seen(get(path).with(alex)))
                    .isNotEqualTo(seen(get(path).with(sam)));
        }
        mvc.perform(get("/api/v1/exercises").param("person", user).with(sam))
                .andExpect(jsonPath("$[*].name", contains("Bench Press (Barbell)")));
    }

    @Test
    void anyRequest_changeByAFriend_leavesYourTrainingAsItWas() throws Exception {
        var alex = person(user, "Alex");
        var sam = person(UUID.randomUUID().toString(), "Sam");
        Logged ofAlex = logged(alex, "Bench Press (Barbell)", 80);
        Logged ofSam = logged(sam, "Squat (Barbell)", 100);
        befriend(alex, sam);
        List<String> before = allSeen(ofAlex, alex);

        String muscles = "{\"primaryMuscle\": \"BICEPS\", \"secondaryMuscles\": []}";
        changes(404, put("/api/v1/exercises/{id}", ofAlex.exercise()).content(muscles), sam);
        changes(404, delete("/api/v1/workouts/{id}", ofAlex.workout()), sam);
        // A routine gets its id from its name, so Sam has one with this id too. Only that one may change
        assertThat(ofSam.routine()).isEqualTo(ofAlex.routine());
        String plan = "{\"exercises\": [{\"exerciseId\": \"%s\", \"sets\": 9}]}".formatted(ofSam.exercise());
        changes(204, put("/api/v1/routines/{id}", ofAlex.routine()).content(plan), sam);
        changes(204, delete("/api/v1/routines/{id}", ofAlex.routine()), sam);
        // The same goes for what both weighed and walked on this day
        changes(204, put("/api/v1/body-weights/{date}", MONDAY).content("{\"weightKg\": 120}"), sam);
        changes(204, delete("/api/v1/body-weights/{date}", MONDAY), sam);
        changes(204, put("/api/v1/steps/{date}", MONDAY).content("{\"steps\": 1}"), sam);
        changes(204, delete("/api/v1/steps/{date}", MONDAY), sam);
        changes(204, put("/api/v1/steps/goal").content("{\"steps\": 5000, \"startsOn\": \"%s\"}".formatted(MONDAY)), sam);
        String goal = JsonPath.read(answer(get("/api/v1/goals").with(alex)), "$[0].id");
        changes(404, delete("/api/v1/goals/{id}", goal), sam);

        assertThat(allSeen(ofAlex, alex)).containsExactlyElementsOf(before);
    }

    @Test
    void anyRequest_idOfAStranger_isNotFound() throws Exception {
        var sam = person(UUID.randomUUID().toString(), "Sam");
        Logged ofKim = logged(person(UUID.randomUUID().toString(), "Kim"), "Bench Press (Barbell)", 60);
        befriend(person(user, "Alex"), sam);
        for (String path : List.of("/api/v1/exercises/" + ofKim.exercise(), "/api/v1/workouts/" + ofKim.workout(),
                "/api/v1/routines/" + ofKim.routine())) {
            mvc.perform(get(path).with(sam)).andExpect(status().isNotFound());
            mvc.perform(get(path).param("person", user).with(sam)).andExpect(status().isNotFound());
        }
    }

    @Test
    void listFriends_friendOfAFriend_isNoFriend() throws Exception {
        var alex = person(user, "Alex");
        var sam = person(UUID.randomUUID().toString(), "Sam");
        String kimId = UUID.randomUUID().toString();
        var kim = person(kimId, "Kim");
        befriend(alex, sam);
        befriend(sam, kim);
        mvc.perform(get("/api/v1/workouts").param("person", user).with(kim)).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/workouts").param("person", kimId).with(alex)).andExpect(status().isNotFound());
        assertThat(friendsOf(alex)).containsExactly("Sam");
        assertThat(friendsOf(kim)).containsExactly("Sam");
        assertThat(friendsOf(sam)).containsExactly("Alex", "Kim");
    }

    @Test
    void acceptInvite_fromSomeoneWhoIsAFriend_changesNothing() throws Exception {
        var alex = person(user, "Alex");
        String samId = UUID.randomUUID().toString();
        var sam = person(samId, "Sam");
        befriend(alex, sam);
        String friends = answer(get("/api/v1/friends").with(alex));

        mvc.perform(post("/api/v1/friend-invites/{token}", invite(alex)).with(sam)).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(user));
        mvc.perform(post("/api/v1/friend-invites/{token}", invite(sam)).with(alex)).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(samId));
        assertThat(answer(get("/api/v1/friends").with(alex))).as("also since when").isEqualTo(friends);
        assertThat(friendsOf(sam)).containsExactly("Alex");
    }

    @Test
    void listFriends_newName_showsUpWithTheNextInvite() throws Exception {
        var sam = person(UUID.randomUUID().toString(), "Sam");
        befriend(person(user, "Alex"), sam);
        invite(person(user, "Alexandra"));
        assertThat(friendsOf(sam)).as("after sending one").containsExactly("Alexandra");
        befriend(person(UUID.randomUUID().toString(), "Kim"), person(user, "Sascha"));
        assertThat(friendsOf(sam)).as("after accepting one").containsExactly("Sascha");
    }

    @Test
    void listFriends_severalFriends_areSortedByName() throws Exception {
        var alex = person(user, "Alex");
        befriend(alex, jwt().jwt(token -> token.subject(UUID.randomUUID().toString())));
        befriend(alex, person(UUID.randomUUID().toString(), "Ben"));
        befriend(alex, person(UUID.randomUUID().toString(), "anna"));
        assertThat(friendsOf(alex)).containsExactly("anna", "Ben", "Someone");
    }

    @Test
    void listInvites_severalOpen_startsWithTheNewestAndLastsAWeek() throws Exception {
        String first = invite();
        String second = invite();
        assertThat(accepting(invite(), "Sam")).isEqualTo(200);
        invite(person(UUID.randomUUID().toString(), "Kim"));
        String invites = answer(signedIn(get("/api/v1/friend-invites")));
        assertThat(JsonPath.<List<String>>read(invites, "$[*].token")).containsExactly(second, first);
        assertThat(Instant.parse(JsonPath.<String>read(invites, "$[0].expiresAt")))
                .isCloseTo(Instant.now().plus(7, ChronoUnit.DAYS), within(1, ChronoUnit.MINUTES));
        mvc.perform(signedIn(get("/api/v1/friend-invites/{token}", first))).andExpect(jsonPath("$.own").value(true));
    }

    /** The ids of what someone logged. */
    private record Logged(String exercise, String workout, String routine) {
    }

    /**
     * Something to see at every address.
     *
     * @param kg what they lift and weigh, and how many steps they take, as another number for everyone tells them apart
     */
    private Logged logged(JwtRequestPostProcessor by, String exercise, int kg) throws Exception {
        String result = answer(upload(HEADER + rows(workout(MONDAY, entry(exercise, set(kg, 10))))).with(by));
        String id = JsonPath.read(result, "$.newExercises[0].id");
        String plan = "{\"name\": \"Full body\", \"exercises\": [{\"exerciseId\": \"%s\", \"sets\": 3}]}".formatted(id);
        String routine = answer(post("/api/v1/routines").with(by).contentType(MediaType.APPLICATION_JSON)
                .content(plan));
        answer(put("/api/v1/body-weights/{date}", MONDAY).with(by).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": %d}".formatted(kg)));
        answer(put("/api/v1/steps/{date}", MONDAY).with(by).contentType(MediaType.APPLICATION_JSON)
                .content("{\"steps\": %d}".formatted(kg)));
        answer(post("/api/v1/goals").with(by).contentType(MediaType.APPLICATION_JSON).content("""
                {"exerciseId": "%s", "weightKg": %d, "reps": 5, "months": 3, "startsOn": "%s"}
                """.formatted(id, kg + 20, MONDAY)));
        return new Logged(id, JsonPath.read(result, "$.latestWorkoutId"), JsonPath.read(routine, "$.id"));
    }

    /** From the running api and not a list by hand, so a new address with a {@code person} is checked as well. */
    private List<String> addressesOf(Logged logged) {
        List<String> addresses = endpoints.getHandlerMethods().entrySet().stream()
                .filter(endpoint -> Stream.of(endpoint.getValue().getMethodParameters())
                        .map(parameter -> parameter.getParameterAnnotation(RequestParam.class))
                        .anyMatch(parameter -> parameter != null && parameter.name().equals("person")))
                .flatMap(endpoint -> endpoint.getKey().getPatternValues().stream())
                .map(path -> path.replace("/exercises/{id}", "/exercises/" + logged.exercise())
                        .replace("/workouts/{id}", "/workouts/" + logged.workout())
                        .replace("/routines/{id}", "/routines/" + logged.routine()))
                .sorted().toList();
        assertThat(addresses).hasSizeGreaterThanOrEqualTo(12);
        return addresses;
    }

    /** When they ask for the training of {@link #user}. */
    private void allAnswer(int status, List<String> addresses, JwtRequestPostProcessor to) {
        assertThat(addresses).allSatisfy(path -> assertThat(mvc.perform(get(path).param("person", user).with(to))
                .andReturn().getResponse().getStatus()).as(path).isEqualTo(status));
    }

    private List<String> allSeen(Logged logged, JwtRequestPostProcessor by) throws Exception {
        List<String> seen = new ArrayList<>();
        for (String path : addressesOf(logged)) {
            seen.add(path + " " + seen(get(path).with(by)));
        }
        return seen;
    }

    private String seen(RequestBuilder request) throws Exception {
        var response = mvc.perform(request).andReturn().getResponse();
        return response.getStatus() + " " + response.getContentAsString(StandardCharsets.UTF_8);
    }

    /** With {@link #user} as the person in the address, which only says whose training to show. */
    private void changes(int status, MockHttpServletRequestBuilder change, JwtRequestPostProcessor by)
            throws Exception {
        mvc.perform(change.param("person", user).contentType(MediaType.APPLICATION_JSON).with(by))
                .andExpect(status().is(status));
    }

    private void befriend(JwtRequestPostProcessor one, JwtRequestPostProcessor other) throws Exception {
        assertThat(accepting(invite(one), other)).isEqualTo(200);
    }

    private List<String> friendsOf(JwtRequestPostProcessor person) throws Exception {
        return JsonPath.read(answer(get("/api/v1/friends").with(person)), "$[*].name");
    }

    private int accepting(String token, String name) throws Exception {
        return accepting(token, person(UUID.randomUUID().toString(), name));
    }

    private int accepting(String token, JwtRequestPostProcessor by) throws Exception {
        return mvc.perform(post("/api/v1/friend-invites/{token}", token).with(by)).andReturn().getResponse().getStatus();
    }
}
