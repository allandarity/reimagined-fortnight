package gym.api;

import gym.shared.InvalidRequestException;
import gym.shared.NotFoundException;
import jakarta.validation.ConstraintViolationException;
import java.util.stream.Collectors;
import org.hibernate.exception.ConstraintViolationException.ConstraintKind;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** The web app shows the details to people as they are. */
@RestControllerAdvice
class ErrorHandler {

    @ExceptionHandler
    ProblemDetail invalid(InvalidRequestException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail notFound(NotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler
    ProblemDetail invalid(ConstraintViolationException e) {
        String detail = e.getConstraintViolations().stream()
                .map(violation -> violation.getPropertyPath() + " " + violation.getMessage())
                .sorted().collect(Collectors.joining(", "));
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detail);
    }

    /** Two requests that save the same thing at the same moment, as from two tabs. The database lets one of them win. */
    @ExceptionHandler
    ProblemDetail savedTwice(DataAccessException e) {
        boolean duplicate = e.getCause() instanceof org.hibernate.exception.ConstraintViolationException refused
                && refused.getKind() == ConstraintKind.UNIQUE;
        if (!duplicate && !(e instanceof ConcurrencyFailureException)) {
            throw e; // A mistake of ours, so it stays an error
        }
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "This was just saved already. Reload to see it.");
    }
}
