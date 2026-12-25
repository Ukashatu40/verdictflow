package io.verdictflow.console.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.events.v1.RiskDecision;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Port to the stored decisions. */
public interface DecisionStore {

    record Decided(EnrichedTransaction tx, RiskDecision decision) {}

    void save(Decided decided);

    Optional<Decided> find(String transactionId);

    /** Newest first. */
    List<Decided> recent(int limit);

    /** Decisions from {@code since} on, for the statistics. Newest first and never more than {@code limit}. */
    List<Decided> since(Instant since, int limit);
}
