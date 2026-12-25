package io.verdictflow.riskscoring.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.services.v1.AnalyseRelationshipsResponse;
import io.verdictflow.services.v1.EvaluateResponse;
import io.verdictflow.services.v1.ScoreResponse;
import java.util.Optional;

/** Port to the three engines. Empty means: no answer in time, use the fallback. */
public interface Engines {

    Optional<EvaluateResponse> rules(EnrichedTransaction tx);

    Optional<ScoreResponse> ml(EnrichedTransaction tx);

    Optional<AnalyseRelationshipsResponse> graph(EnrichedTransaction tx);
}
