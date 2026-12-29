package gym.api;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class StepsIT extends IntegrationTest {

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

    @Test
    void recordSteps_outsideTheContract_isRefused() throws Exception {
        for (String refused : new String[] {"{\"steps\": -1}", "{\"steps\": 200001}", "{\"steps\": null}", "{}"}) {
            putSteps("2026-12-18", refused, 400);
        }
        mvc.perform(signedIn(get("/api/v1/steps"))).andExpect(jsonPath("$.days", hasSize(0)));

        putSteps("2026-12-18", "{\"steps\": 0}", 204);
        putSteps("2026-12-19", "{\"steps\": 200000}", 204);
        mvc.perform(signedIn(get("/api/v1/steps"))).andExpect(jsonPath("$.days[*].steps", contains(0, 200000)));
    }
}
