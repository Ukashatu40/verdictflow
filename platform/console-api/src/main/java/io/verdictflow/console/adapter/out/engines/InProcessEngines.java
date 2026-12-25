package io.verdictflow.console.adapter.out.engines;

import io.verdictflow.anomaly.application.ScoreTransaction;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.graph.GraphReader;
import io.verdictflow.graphanalysis.application.AnalyseRelationships;
import io.verdictflow.riskscoring.application.Engines;
import io.verdictflow.ruleengine.application.EvaluateTransaction;
import io.verdictflow.services.v1.AnalyseRelationshipsResponse;
import io.verdictflow.services.v1.EvaluateResponse;
import io.verdictflow.services.v1.ScoreResponse;
import java.time.Instant;
import java.util.Optional;

/** Calls the use cases of the three engines directly. In the full system the same calls go through gRPC. */
public final class InProcessEngines implements Engines {

    private final EvaluateTransaction rules;
    private final ScoreTransaction models;
    private final AnalyseRelationships relationships;
    private final GraphReader graph;

    public InProcessEngines(EvaluateTransaction rules, ScoreTransaction models, AnalyseRelationships relationships, GraphReader graph) {
        this.rules = rules;
        this.models = models;
        this.relationships = relationships;
        this.graph = graph;
    }

    @Override
    public Optional<EvaluateResponse> rules(EnrichedTransaction tx) {
        return Optional.of(rules.evaluate(tx, Instant.ofEpochSecond(tx.getCore().getReceivedAt().getSeconds())).toResponse());
    }

    @Override
    public Optional<ScoreResponse> ml(EnrichedTransaction tx) {
        return Optional.of(models.score(tx).toResponse());
    }

    @Override
    public Optional<AnalyseRelationshipsResponse> graph(EnrichedTransaction tx) {
        return Optional.of(relationships.analyse(tx).toResponse(graph.asOf()));
    }
}
