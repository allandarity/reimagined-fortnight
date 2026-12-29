package gym.api;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class BodyWeightIT extends IntegrationTest {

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

    private static MockHttpServletRequestBuilder weighIn(String date, @Nullable Object weightKg) {
        return put("/api/v1/body-weights/{date}", date).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": " + weightKg + "}");
    }

    @Test
    void getBodyWeights_severalDays_areOldestFirstWithTheirTrend() throws Exception {
        mvc.perform(signedIn(weighIn("2026-12-15", 81))).andExpect(status().isNoContent());
        mvc.perform(signedIn(weighIn("2026-12-14", 80))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/body-weights")))
                .andExpect(jsonPath("$.entries[*].date", contains("2026-12-14", "2026-12-15")))
                .andExpect(jsonPath("$.entries[*].trendKg", contains(80.0, 80.1)))
                .andExpect(jsonPath("$.weeklyChangeKg").doesNotHaveJsonPath());

        // Three over a week are enough to tell the change
        mvc.perform(signedIn(weighIn("2026-12-22", 79))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/body-weights")))
                .andExpect(jsonPath("$.entries[*].weightKg", contains(80.0, 81.0, 79.0)))
                .andExpect(jsonPath("$.entries[2].trendKg").value(79.53))
                .andExpect(jsonPath("$.weeklyChangeKg").value(-1.29));
    }

    @Test
    void recordBodyWeight_notAWeighIn_isRefused() throws Exception {
        for (var refused : List.of(weighIn("2026-12-14", 19.9), weighIn("2026-12-14", 400.1),
                weighIn("2026-12-14", null), weighIn("2026-12-14", 80).content("{}"),
                weighIn("2026-12-14", "\"heavy\""), weighIn("2026-02-30", 80), weighIn("today", 80))) {
            mvc.perform(signedIn(refused)).andExpect(status().isBadRequest());
        }
        mvc.perform(signedIn(get("/api/v1/body-weights"))).andExpect(jsonPath("$.entries", hasSize(0)));

        mvc.perform(signedIn(weighIn("2026-12-14", 20))).andExpect(status().isNoContent());
        mvc.perform(signedIn(weighIn("2026-12-15", 400))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/body-weights")))
                .andExpect(jsonPath("$.entries[*].weightKg", contains(20.0, 400.0)));
    }
}
