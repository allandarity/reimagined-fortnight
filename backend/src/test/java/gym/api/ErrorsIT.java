package gym.api;

import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.blankOrNullString;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesRegex;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class ErrorsIT extends IntegrationTest {

    @Test
    void anyRequest_invalidValue_explainsWhatIsWrong() throws Exception {
        mvc.perform(signedIn(put("/api/v1/body-weights/2026-12-16")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weightKg\": 5}")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail")
                        .value("Check what you filled in: weightKg must be greater than or equal to 20."));
        mvc.perform(signedIn(get("/api/v1/progress/weeks").param("weeks", "0"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Check the address: weeks must be greater than or equal to 1."));
        mvc.perform(signedIn(get("/api/v1/workouts/f3a1"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Check the address: \"f3a1\" is no valid id."));
        mvc.perform(signedIn(get("/api/v1/progress/week").param("start", "2026-02-30")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Check the address: \"2026-02-30\" is no valid start."));
    }

    @Test
    void anyRequest_anyMistake_isExplainedWithoutShowingTheCode() throws Exception {
        String weight = "/api/v1/body-weights/2026-12-16";
        refuses(400, put(weight).contentType(MediaType.APPLICATION_JSON).content("{\"weightKg\": "));
        refuses(400, put(weight).contentType(MediaType.APPLICATION_JSON).content("{\"weightKg\": \"heavy\"}"));
        refuses(400, put(weight).contentType(MediaType.APPLICATION_JSON));
        refuses(415, put(weight).contentType(MediaType.TEXT_PLAIN).content("80"));
        refuses(405, patch(weight));
        refuses(404, get("/api/v1/nothing"));
        refuses(400, post("/api/v1/imports").contentType(MediaType.MULTIPART_FORM_DATA));
    }

    @Test
    void anyRequest_valueOnlyJavaWouldTake_isRefused() throws Exception {
        for (String date : List.of("0000-01-01", "-5000-01-01", "+10000-01-01", "+999999999-12-31")) {
            refuses(400, put("/api/v1/body-weights/{date}", date).contentType(MediaType.APPLICATION_JSON)
                    .content("{\"weightKg\": 80}"));
            refuses(400, get("/api/v1/progress/week").param("start", date));
        }
        refuses(400, post("/api/v1/routines").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"Push\", \"exercises\": [null]}"));
        refuses(400, put("/api/v1/exercises/{id}", UUID.randomUUID()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"primaryMuscle\": \"CHEST\", \"secondaryMuscles\": [null]}"));
    }

    @Test
    void anyRequest_severalMistakes_namesAllOfThem() throws Exception {
        mvc.perform(signedIn(post("/api/v1/routines")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"\", \"exercises\": [{\"sets\": 21}]}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", allOf(containsString("name size must be between 1 and 80"),
                        containsString("exercises[0].exerciseId must not be null"),
                        containsString("exercises[0].sets must be less than or equal to 20"))));
    }

    private void refuses(int status, MockHttpServletRequestBuilder request) throws Exception {
        mvc.perform(signedIn(request)).andExpect(status().is(status))
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(status)).andExpect(jsonPath("$.detail", not(blankOrNullString())))
                // No names of classes, as in the message of an exception
                .andExpect(jsonPath("$.detail", not(matchesRegex("(?s).*(Exception|Dto|java\\.).*"))));
    }
}
