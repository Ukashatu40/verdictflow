package io.verdictflow.console.adapter.in.http;

import com.google.protobuf.InvalidProtocolBufferException;
import com.google.protobuf.Message;
import com.google.protobuf.util.JsonFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/** Messages of the contract are written in their JSON form, as the gateway does for the public API. */
final class Json {

    private static final JsonFormat.Printer PRINTER = JsonFormat.printer().omittingInsignificantWhitespace();

    private Json() {}

    static ResponseEntity<String> of(Message message) {
        try {
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(PRINTER.print(message));
        } catch (InvalidProtocolBufferException e) {
            throw new IllegalStateException(e);
        }
    }
}
