package gym.api;

import gym.shared.InvalidRequestException;
import gym.shared.NotFoundException;
import jakarta.validation.ConstraintViolationException;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.hibernate.exception.ConstraintViolationException.ConstraintKind;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/** The web app shows the details to people as they are. Comes before the handler of Spring, which says less. */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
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
    ProblemDetail invalid(MethodArgumentNotValidException e) {
        return invalid("Check what you filled in: ", e.getFieldErrors().stream()
                .map(error -> error.getField() + " " + error.getDefaultMessage()));
    }

    @ExceptionHandler
    ProblemDetail invalid(ConstraintViolationException e) {
        return invalid("Check the address: ", e.getConstraintViolations().stream()
                // A path is the name of a method and then the one of its parameter
                .map(violation -> violation.getPropertyPath().toString().replaceFirst(".*?\\.", "") + " "
                        + violation.getMessage()));
    }

    /** Mostly a link that was cut off. */
    @ExceptionHandler
    ProblemDetail invalid(MethodArgumentTypeMismatchException e) {
        return invalid("Check the address: ", Stream.of("\"" + e.getValue() + "\" is no valid " + e.getName()));
    }

    /** The limit is in application.yaml. In front of the api, nginx says the same. */
    @ExceptionHandler
    ProblemDetail tooBig(MaxUploadSizeExceededException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE,
                "This file is too big. It can be 20 MB at most.");
    }

    private static ProblemDetail invalid(String advice, Stream<String> reasons) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                reasons.sorted().collect(Collectors.joining(", ", advice, ".")));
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
