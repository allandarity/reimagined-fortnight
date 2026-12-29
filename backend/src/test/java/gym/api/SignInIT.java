package gym.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nimbusds.jose.PlainHeader;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Who gets in at all. What friends get to see is in {@link FriendsIT}. */
class SignInIT extends IntegrationTest {

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping endpoints;

    @Test
    void anyRequest_withoutSigningIn_isUnauthorized() throws Exception {
        Map<String, Integer> answers = new TreeMap<>();
        // From the running api and not a list by hand, so a new endpoint is checked as well
        for (RequestMappingInfo endpoint : endpoints.getHandlerMethods().keySet()) {
            for (RequestMethod method : endpoint.getMethodsCondition().getMethods()) {
                for (String path : endpoint.getPatternValues()) {
                    var request = request(method.asHttpMethod(), path.replaceAll("\\{\\w+}", "1"));
                    answers.put(method + " " + path, mvc.perform(request).andReturn().getResponse().getStatus());
                }
            }
        }
        assertThat(answers).hasSizeGreaterThan(30)
                .allSatisfy((endpoint, status) -> assertThat(status).as(endpoint).isEqualTo(401));
    }

    @Test
    void actuator_anyone_showsOnlyItsHealth() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
        for (String path : List.of("/actuator", "/actuator/env", "/actuator/loggers")) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
        // Anyone can create an account, so signing in must not show more
        for (String path : List.of("/actuator/env", "/actuator/loggers")) {
            mvc.perform(signedIn(get(path))).andExpect(status().isNotFound());
        }
    }

    @Test
    void anyRequest_tokenKeycloakWouldNotGive_isUnauthorized() throws Exception {
        String good = token(key, claims -> {});
        Map<String, String> bad = Map.of(
                // Clocks may be a minute apart
                "expired", token(key, claims -> claims.expiresAt(Instant.now().minusSeconds(90))),
                "from elsewhere", token(key, claims -> claims.issuer(issuer + "-of-someone-else")),
                "for another app", token(key, claims -> claims.audience(List.of("account"))),
                "signed by someone else", token(new RSAKeyGenerator(2048).generate(), claims -> {}),
                "not signed", "Bearer " + new PlainHeader().toBase64URL() + "." + good.split("\\.")[1] + ".",
                "no token", "Bearer nonsense");
        assertThat(answerTo(good)).isEqualTo(200);
        assertThat(bad.entrySet())
                .allSatisfy(token -> assertThat(answerTo(token.getValue())).as(token.getKey()).isEqualTo(401));
    }

    private int answerTo(String token) throws Exception {
        return mvc.perform(get("/api/v1/friends").header("Authorization", token)).andReturn().getResponse().getStatus();
    }
}
