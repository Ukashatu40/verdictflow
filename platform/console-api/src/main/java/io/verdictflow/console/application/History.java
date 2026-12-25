package io.verdictflow.console.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import java.util.Map;

/** Port to what the platform remembers: windows of recent payments, facts per card from the daily batch, and the graph. */
public interface History {

    /** What the daily batch knows about a card, for example is_new_country. */
    void describe(String card, Map<String, Object> batch);

    /** A payment that happened before. It is remembered but not decided. */
    void record(EnrichedTransaction tx);

    /** The card is that of a victim. A device that was new to it belongs to the fraudster. */
    void confirmFraud(EnrichedTransaction tx);

    void forgetEverything();
}
