package gym.api;

import gym.shared.UserId;
import java.util.UUID;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/** The generated interfaces have no room for the caller, so controllers get it from here. */
@Component
class CurrentUser {

    UserId id() {
        return new UserId(UUID.fromString(token().getSubject()));
    }

    /** What friends get to see. Never the email address, which not everyone wants to share. */
    String name() {
        String name = token().getClaimAsString("name");
        return name == null || name.isBlank() ? "Someone" : name;
    }

    private static Jwt token() {
        return ((JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication()).getToken();
    }
}
