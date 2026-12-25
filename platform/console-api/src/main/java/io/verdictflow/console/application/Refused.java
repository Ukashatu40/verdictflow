package io.verdictflow.console.application;

/** A request that cannot be done as asked. The reasons are those of gRPC, as in the public API. */
public final class Refused extends RuntimeException {

    public enum Reason { INVALID_ARGUMENT, NOT_FOUND, FAILED_PRECONDITION, ABORTED }

    private final Reason reason;

    public Refused(Reason reason, String message) {
        super(message, null, false, false);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
