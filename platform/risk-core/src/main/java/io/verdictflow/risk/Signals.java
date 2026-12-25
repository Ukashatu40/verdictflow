package io.verdictflow.risk;

import io.verdictflow.services.v1.AnalyseRelationshipsResponse;
import io.verdictflow.services.v1.EvaluateResponse;
import io.verdictflow.services.v1.ScoreResponse;
import java.util.Optional;

/** What the engines said. Empty means that an engine did not answer in time. */
public record Signals(Optional<EvaluateResponse> rules, Optional<ScoreResponse> ml, Optional<AnalyseRelationshipsResponse> graph) {}
