package gym.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.sun.net.httpserver.HttpServer;
import gym.log.LoggedSet;
import gym.log.StoredWorkout;
import gym.log.Workout;
import jakarta.validation.Validator;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Runs the whole api on a real Postgres. Starting that takes seconds, so all tests share one that is already running, and
 * every test is a new user, so they don't get in each other's way. Most tests use {@link #mvc}, which is quick because it
 * leaves out the web server. That runs as well, for what depends on it.
 */
// Without these levels Spring tells for every class how it found the api
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = {
        "logging.level.org.springframework.test=warn", "logging.level.org.springframework.boot.test=warn"})
@AutoConfigureMockMvc
@Import(IntegrationTest.Surroundings.class)
abstract class IntegrationTest {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.ENGLISH);
    static final String HEADER = "title,start_time,end_time,description,exercise_title,superset_id,"
            + "exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\n";
    static final String FIRST = """
            Push,"7 Dec 2026, 10:00","7 Dec 2026, 11:00",,Bench Press (Barbell),,,0,normal,80,10,,,8
            Push,"7 Dec 2026, 10:00","7 Dec 2026, 11:00",,Bench Press (Barbell),,,1,normal,80,8,,,9
            """;
    static final String SECOND = """
            Push,"14 Dec 2026, 10:00","14 Dec 2026, 11:00",,Bench Press (Barbell),,,0,normal,80,12,,,8
            Push,"14 Dec 2026, 10:00","14 Dec 2026, 11:00",,Treadmill,,,0,normal,,,2.5,900,
            """;

    @TestConfiguration(proxyBeanMethods = false)
    static class Surroundings {

        /** A bean and not a @Container, which stops after each class while the api goes on for the next. */
        @Bean
        @ServiceConnection
        PostgreSQLContainer postgres() {
            // Nobody misses this database after a power cut, and it starts some seconds sooner this way
            return new PostgreSQLContainer("postgres:18-alpine").withEnv("POSTGRES_INITDB_ARGS", "--no-sync");
        }

        /**
         * Holds every answer in every test against the contract, as the web app relies on what that says is always
         * there. The api doesn't check that by itself: it leaves out whatever is null.
         */
        @RestControllerAdvice
        static class Contract implements ResponseBodyAdvice<Object> {

            private final Validator validator;

            Contract(Validator validator) {
                this.validator = validator;
            }

            @Override
            public boolean supports(MethodParameter answer, Class<? extends HttpMessageConverter<?>> converter) {
                return true;
            }

            @Override
            public @Nullable Object beforeBodyWrite(@Nullable Object body, MethodParameter answer, MediaType type,
                                                    Class<? extends HttpMessageConverter<?>> converter,
                                                    ServerHttpRequest request, ServerHttpResponse response) {
                Stream<?> parts = body instanceof Collection<?> all ? all.stream() : Stream.ofNullable(body);
                assertThat(parts.flatMap(part -> validator.validate(part).stream())
                        .map(broken -> broken.getPropertyPath() + " " + broken.getMessage()))
                        .as("What the contract promises, but the answer to %s breaks", request.getURI()).isEmpty();
                return body;
            }
        }
    }

    /** What Keycloak signs its tokens with. */
    static RSAKey key;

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

    @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}")
    String issuer;

    final String user = UUID.randomUUID().toString();

    <B extends AbstractMockHttpServletRequestBuilder<B>> B signedIn(B request) {
        return request.with(jwt().jwt(token -> token.subject(user)));
    }

    /**
     * A real token, as {@link #signedIn} skips every check of it.
     *
     * @param change what is different from a token of Keycloak
     */
    String token(RSAKey signedWith, Consumer<JwtClaimsSet.Builder> change) {
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder().issuer(issuer).audience(List.of("gym-api")).subject(user)
                .expiresAt(Instant.now().plusSeconds(60));
        change.accept(claims);
        return "Bearer " + new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(signedWith)))
                .encode(JwtEncoderParameters.from(claims.build())).getTokenValue();
    }

    MockMultipartHttpServletRequestBuilder upload(String csv) {
        var file = new MockMultipartFile("file", "workouts.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));
        return signedIn(multipart("/api/v1/imports").file(file));
    }

    /** @param rows as in an export, for what has to do with the file itself */
    String imported(String rows) throws Exception {
        return answer(upload(HEADER + rows));
    }

    /** Uploads what Hevy would export for these. Shorthand writes them down. */
    String imported(StoredWorkout... workouts) throws Exception {
        return imported(rows(workouts));
    }

    String imported(List<StoredWorkout> workouts) throws Exception {
        return imported(workouts.toArray(StoredWorkout[]::new));
    }

    /** One per set, which repeats the workout. */
    static String rows(StoredWorkout... workouts) {
        return Stream.of(workouts).map(StoredWorkout::workout).flatMap(workout -> workout.entries().stream()
                .flatMap(entry -> IntStream.range(0, entry.sets().size()).mapToObj(index -> row(workout, entry, index))))
                .collect(Collectors.joining());
    }

    private static String row(Workout workout, Workout.Entry entry, int index) {
        LoggedSet set = entry.sets().get(index);
        return Stream.of(workout.title(), TIME.format(workout.startedAt()), TIME.format(workout.endedAt()),
                        workout.description(), entry.exerciseName(), entry.supersetId(), entry.notes(), index,
                        set.type().name().toLowerCase(Locale.ROOT), set.weightKg(), set.reps(), set.distanceKm(),
                        set.durationSeconds(), set.rpe())
                .map(value -> value == null ? "" : "\"" + value.toString().replace("\"", "\"\"") + "\"")
                .collect(Collectors.joining(",", "", "\n"));
    }

    /** What the api says when all is well, to read with JsonPath what the next request needs. */
    String answer(RequestBuilder request) throws Exception {
        return mvc.perform(request).andExpect(status().is2xxSuccessful()).andReturn().getResponse()
                .getContentAsString(StandardCharsets.UTF_8);
    }

    /** Runs them at the same moment, as from two tabs. */
    @SafeVarargs
    static <T> List<T> atOnce(Callable<T>... tasks) throws Exception {
        List<T> results = new ArrayList<>();
        try (ExecutorService threads = Executors.newFixedThreadPool(tasks.length)) {
            for (Future<T> result : threads.invokeAll(List.of(tasks))) {
                results.add(result.get());
            }
        }
        return results;
    }

    static JwtRequestPostProcessor person(String id, String name) {
        return jwt().jwt(token -> token.subject(id).claim("name", name));
    }

    String invite() throws Exception {
        return invite(person(user, "Alex"));
    }

    String invite(JwtRequestPostProcessor from) throws Exception {
        return JsonPath.read(answer(post("/api/v1/friend-invites").with(from)), "$.token");
    }
}
