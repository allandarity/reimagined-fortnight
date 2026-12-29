package gym.api;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class GoalsIT extends IntegrationTest {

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
}
