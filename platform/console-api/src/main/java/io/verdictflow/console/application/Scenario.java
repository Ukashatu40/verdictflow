package io.verdictflow.console.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/** A story that the simulator can play. Everything in it is invented. {@code texts}: language to words. */
public record Scenario(String id, Map<String, Words> texts, Supplier<Play> play) {

    public record Words(String title, String description) {}

    /** One run with new, random cards: what happened before, and the payment to decide. */
    public record Play(Map<String, Map<String, Object>> cards, List<EnrichedTransaction> before, EnrichedTransaction payment) {}
}
