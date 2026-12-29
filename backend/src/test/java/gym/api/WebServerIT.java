package gym.api;

import static gym.Shorthand.MONDAY;
import static gym.Shorthand.entry;
import static gym.Shorthand.set;
import static gym.Shorthand.workout;
import static org.assertj.core.api.Assertions.assertThat;

import com.jayway.jsonpath.JsonPath;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * Over the network and with a real token, as the web app does it. The other tests skip the web server, which is what
 * takes uploads apart and limits their size.
 */
class WebServerIT extends IntegrationTest {

    private static final MediaType FORM = MediaType.parseMediaType("multipart/form-data; boundary=form");

    @LocalServerPort
    int port;

    private RestTestClient client;

    @BeforeEach
    void signIn() {
        client = RestTestClient.bindToServer().baseUrl("http://localhost:" + port + "/api/v1")
                .defaultHeader("Authorization", token(key, claims -> {})).build();
    }

    @Test
    void importWorkouts_namesInAnyLanguage_comeBackAsTheyWere() {
        uploaded("Übungen 💪.csv", rows(workout("Drücken ☀️", MONDAY, entry("懸垂", set(20, 8)))));
        assertThat(JsonPath.<String>read(body("/imports"), "$[0].fileName")).isEqualTo("Übungen 💪.csv");
        assertThat(JsonPath.<String>read(body("/workouts"), "$[0].title")).isEqualTo("Drücken ☀️");
        assertThat(JsonPath.<String>read(body("/exercises"), "$[0].name")).isEqualTo("懸垂");
    }

    @Test
    void importWorkouts_nearlyTwentyMegabytes_isTaken() {
        // Hevy repeats the description of a workout for every set, so this is a lot to send and little to save
        String description = "x".repeat(100_000);
        String result = uploaded("workouts.csv", IntStream.range(0, 199).mapToObj(index ->
                "Push,\"7 Dec 2026, 10:00\",\"7 Dec 2026, 11:00\",%s,Bench Press (Barbell),,,%d,normal,80,10,,,8\n"
                        .formatted(description, index)).collect(Collectors.joining()));
        assertThat(JsonPath.<Integer>read(result, "$.summary.rowsRead")).isEqualTo(199);
    }

    @Test
    void importWorkouts_fileTooBig_saysSo() throws Exception {
        // Sent without its length, so the server finds out near the end. It hangs up when much is left, and then the
        // client of Java misses the answer, unlike browsers
        byte[] tooBig = form("workouts.csv", Map.of("file", new byte[20 * 1024 * 1024 + 1]));
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/imports"))
                .header("Authorization", token(key, claims -> {})).header("Content-Type", FORM.toString())
                .POST(BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(tooBig))).build();
        try (HttpClient java = HttpClient.newHttpClient()) {
            var answer = java.send(request, BodyHandlers.ofString());
            assertThat(answer.statusCode()).isEqualTo(413);
            assertThat(answer.headers().firstValue("Content-Type")).contains("application/problem+json");
            assertThat(JsonPath.<String>read(answer.body(), "$.detail"))
                    .isEqualTo("This file is too big. It can be 20 MB at most.");
        }
    }

    @Test
    void getPhoto_savedBefore_comesBackByteForByteAndIsNotKept() {
        byte[] full = photo(300_000);
        byte[] small = photo(40_000);
        client.put().uri("/photos/2026-12-16/FRONT").contentType(FORM)
                .body(form("front.jpg", Map.of("full", full, "small", small))).exchange().expectStatus().isNoContent();
        for (var size : Map.of("FULL", full, "SMALL", small).entrySet()) {
            client.get().uri("/photos/2026-12-16/FRONT?size=" + size.getKey()).exchange()
                    .expectHeader().contentType(MediaType.IMAGE_JPEG)
                    // Or whoever uses the browser next could find them
                    .expectHeader().value("Cache-Control", keep -> assertThat(keep).contains("no-store"))
                    .expectBody(byte[].class).isEqualTo(size.getValue());
        }
    }

    private String uploaded(String fileName, String rows) {
        byte[] export = (HEADER + rows).getBytes(StandardCharsets.UTF_8);
        return client.post().uri("/imports").contentType(FORM).body(form(fileName, Map.of("file", export))).exchange()
                .expectStatus().isCreated().expectBody(String.class).returnResult().getResponseBody();
    }

    private String body(String path) {
        return client.get().uri(path).exchange().expectStatus().isOk().expectBody(String.class).returnResult()
                .getResponseBody();
    }

    /** As browsers send it, with the name of a file in plain UTF-8. */
    private static byte[] form(String fileName, Map<String, byte[]> files) {
        var form = new ByteArrayOutputStream();
        files.forEach((part, content) -> {
            form.writeBytes("--form\r\nContent-Disposition: form-data; name=\"%s\"; filename=\"%s\"\r\n\r\n"
                    .formatted(part, fileName).getBytes(StandardCharsets.UTF_8));
            form.writeBytes(content);
            form.writeBytes("\r\n".getBytes(StandardCharsets.UTF_8));
        });
        form.writeBytes("--form--\r\n".getBytes(StandardCharsets.UTF_8));
        return form.toByteArray();
    }

    /** Starts like a JPEG, and then has every byte there is. */
    private static byte[] photo(int length) {
        byte[] photo = new byte[length];
        for (int i = 0; i < length; i++) {
            photo[i] = (byte) i;
        }
        photo[0] = (byte) 0xFF;
        photo[1] = (byte) 0xD8;
        photo[2] = (byte) 0xFF;
        return photo;
    }
}
