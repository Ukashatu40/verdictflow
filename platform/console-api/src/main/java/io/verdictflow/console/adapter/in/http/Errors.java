package io.verdictflow.console.adapter.in.http;

import io.verdictflow.console.application.Refused;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Errors in the form of the public API: the code of gRPC and a message. Causes go to the log, never to the caller. */
@RestControllerAdvice
public class Errors {

    record Body(int code, String message) {}

    private static final Logger LOG = LoggerFactory.getLogger(Errors.class);

    @ExceptionHandler
    ResponseEntity<Body> refused(Refused e) {
        return switch (e.reason()) {
            case INVALID_ARGUMENT -> body(400, 3, e.getMessage());
            case NOT_FOUND -> body(404, 5, e.getMessage());
            case FAILED_PRECONDITION -> body(400, 9, e.getMessage());
            case ABORTED -> body(409, 10, e.getMessage());
        };
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<Body> unreadable(Exception e) {
        return body(400, 3, "the request could not be read");
    }

    @ExceptionHandler
    ResponseEntity<Body> unknown(NoResourceFoundException e) {
        return body(404, 5, "no such path");
    }

    /** The browser is gone. Nobody reads an answer. */
    @ExceptionHandler
    void gone(AsyncRequestNotUsableException e) {}

    @ExceptionHandler
    ResponseEntity<Body> failed(IllegalStateException e) {
        LOG.error("a request failed", e);
        return body(503, 14, "temporarily unavailable, try again");
    }

    private static ResponseEntity<Body> body(int status, int code, String message) {
        return ResponseEntity.status(status).body(new Body(code, message));
    }
}
