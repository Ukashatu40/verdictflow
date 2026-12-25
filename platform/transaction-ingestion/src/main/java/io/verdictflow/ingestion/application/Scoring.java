package io.verdictflow.ingestion.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.events.v1.RiskDecision;
import java.util.Optional;

/** risk-scoring. Empty when it does not answer in time. */
public interface Scoring {

    Optional<RiskDecision> decide(EnrichedTransaction tx);
}
