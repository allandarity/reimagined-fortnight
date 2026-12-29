package gym.api;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

class PhotosIT extends IntegrationTest {

    private MockMultipartHttpServletRequestBuilder photo(String day, byte[] full, byte[] small) {
        return signedIn(multipart(HttpMethod.PUT, "/api/v1/photos/" + day)
                .file(new MockMultipartFile("full", "full.jpg", "image/jpeg", full))
                .file(new MockMultipartFile("small", "small.jpg", "image/jpeg", small)));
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

    private MockHttpServletRequestBuilder photoDay(String body) {
        return signedIn(put("/api/v1/photos/day")).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    void savePhoto_refused_leavesTheOneBeforeIt() throws Exception {
        byte[] text = "not a photo".getBytes(StandardCharsets.UTF_8);
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        for (String day : List.of("2026-12-16/FRONT", "2026-12-17/FRONT")) {
            for (var refused : List.of(photo(day, jpeg(3), text), photo(day, text, jpeg(4)),
                    photo(day, jpeg(3), new byte[0]))) {
                mvc.perform(refused).andExpect(status().isBadRequest()).andExpect(jsonPath("$.detail")
                        .value("This isn't a photo that can be shown here. Try another one."));
            }
            for (String only : List.of("full", "small")) {
                mvc.perform(signedIn(multipart(HttpMethod.PUT, "/api/v1/photos/" + day)
                                .file(new MockMultipartFile(only, "photo.jpg", "image/jpeg", jpeg(3)))))
                        .andExpect(status().isBadRequest());
            }
        }
        mvc.perform(photo("2026-12-16/SIDEWAYS", jpeg(3), jpeg(4))).andExpect(status().isBadRequest());
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photos[*].date", contains("2026-12-16")));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT"))).andExpect(content().bytes(jpeg(1)));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT?size=SMALL"))).andExpect(content().bytes(jpeg(2)));
    }

    @Test
    void savePhoto_severalPosesOnADay_keepsThemApart() throws Exception {
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        mvc.perform(photo("2026-12-16/SIDE", jpeg(3), jpeg(4))).andExpect(status().isNoContent());
        mvc.perform(photo("2026-12-16/BACK", jpeg(5), jpeg(6))).andExpect(status().isNoContent());

        mvc.perform(photo("2026-12-16/SIDE", jpeg(7), jpeg(8))).andExpect(status().isNoContent());
        mvc.perform(signedIn(delete("/api/v1/photos/2026-12-16/FRONT"))).andExpect(status().isNoContent());
        mvc.perform(signedIn(get("/api/v1/photos")))
                .andExpect(jsonPath("$.photos[*].pose", containsInAnyOrder("SIDE", "BACK")));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT"))).andExpect(status().isNotFound());
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/SIDE"))).andExpect(content().bytes(jpeg(7)));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/BACK"))).andExpect(content().bytes(jpeg(5)));
    }

    @Test
    void setPhotoDay_twoPeople_keepsOneForEach() throws Exception {
        var sam = person(UUID.randomUUID().toString(), "Sam");
        // A Wednesday, for both of them
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        mvc.perform(photo("2026-12-16/FRONT", jpeg(3), jpeg(4)).with(sam)).andExpect(status().isNoContent());
        mvc.perform(photoDay("{\"day\": \"SATURDAY\"}")).andExpect(status().isNoContent());
        mvc.perform(photoDay("{\"day\": \"SUNDAY\"}")).andExpect(status().isNoContent());
        mvc.perform(photoDay("{\"day\": \"SOMEDAY\"}")).andExpect(status().isBadRequest());
        mvc.perform(photoDay("{\"day\": \"MONDAY\"}").with(sam)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/photos").with(sam)).andExpect(jsonPath("$.photoDay").value("MONDAY"))
                .andExpect(jsonPath("$.dueOn").value("2026-12-21"));

        mvc.perform(photoDay("{}").with(sam)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/photos").with(sam)).andExpect(jsonPath("$.photoDay").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.dueOn").value("2026-12-23"));
        mvc.perform(signedIn(get("/api/v1/photos"))).andExpect(jsonPath("$.photoDay").value("SUNDAY"))
                .andExpect(jsonPath("$.dueOn").value("2026-12-20"));
    }

    @Test
    void getPhoto_ofSomeoneElse_isNotFound() throws Exception {
        mvc.perform(photo("2026-12-16/FRONT", jpeg(1), jpeg(2))).andExpect(status().isNoContent());
        var friend = person(UUID.randomUUID().toString(), "Sam");
        mvc.perform(post("/api/v1/friend-invites/{token}", invite()).with(friend)).andExpect(status().isOk());
        var stranger = person(UUID.randomUUID().toString(), "Kim");

        for (var other : List.of(friend, stranger)) {
            for (String asking : List.of("?", "?person=" + user + "&")) {
                String address = "/api/v1/photos/2026-12-16/FRONT" + asking;
                mvc.perform(get("/api/v1/photos" + asking).with(other)).andExpect(jsonPath("$.photos", hasSize(0)));
                mvc.perform(get(address + "size=FULL").with(other)).andExpect(status().isNotFound());
                mvc.perform(get(address + "size=SMALL").with(other)).andExpect(status().isNotFound());
                mvc.perform(delete(address).with(other)).andExpect(status().isNotFound());
            }
            // What they save becomes their own
            mvc.perform(photo("2026-12-16/FRONT?person=" + user, jpeg(3), jpeg(4)).with(other))
                    .andExpect(status().isNoContent());
            mvc.perform(get("/api/v1/photos/2026-12-16/FRONT").with(other)).andExpect(content().bytes(jpeg(3)));
        }
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT"))).andExpect(content().bytes(jpeg(1)));
        mvc.perform(signedIn(get("/api/v1/photos/2026-12-16/FRONT?size=SMALL"))).andExpect(content().bytes(jpeg(2)));
    }
}
