package io.verdictflow.riskscoring.adapter.out.engines;

import io.verdictflow.client.GuardedCall;
import io.verdictflow.client.ServicePolicies;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.riskscoring.application.Engines;
import io.verdictflow.services.v1.AnalyseRelationshipsRequest;
import io.verdictflow.services.v1.AnalyseRelationshipsResponse;
import io.verdictflow.services.v1.AnomalyDetectionServiceGrpc;
import io.verdictflow.services.v1.EvaluateRequest;
import io.verdictflow.services.v1.EvaluateResponse;
import io.verdictflow.services.v1.GraphAnalysisServiceGrpc;
import io.verdictflow.services.v1.RuleEngineServiceGrpc;
import io.verdictflow.services.v1.ScoreRequest;
import io.verdictflow.services.v1.ScoreResponse;
import io.grpc.Channel;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.Optional;

public final class EngineClients implements Engines {

    private final GuardedCall<EvaluateRequest, EvaluateResponse> rules;
    private final GuardedCall<ScoreRequest, ScoreResponse> ml;
    private final GuardedCall<AnalyseRelationshipsRequest, AnalyseRelationshipsResponse> graph;

    public EngineClients(Channel ruleEngine, Channel anomalyDetection, Channel graphAnalysis, ServicePolicies policies, MeterRegistry metrics) {
        this.rules = new GuardedCall<>(ruleEngine, RuleEngineServiceGrpc.getEvaluateMethod(), policies, metrics);
        this.ml = new GuardedCall<>(anomalyDetection, AnomalyDetectionServiceGrpc.getScoreMethod(), policies, metrics);
        this.graph = new GuardedCall<>(graphAnalysis, GraphAnalysisServiceGrpc.getAnalyseRelationshipsMethod(), policies, metrics);
    }

    @Override
    public Optional<EvaluateResponse> rules(EnrichedTransaction tx) {
        return rules.call(EvaluateRequest.newBuilder().setTransaction(tx).build());
    }

    @Override
    public Optional<ScoreResponse> ml(EnrichedTransaction tx) {
        return ml.call(ScoreRequest.newBuilder().setTransaction(tx).build());
    }

    @Override
    public Optional<AnalyseRelationshipsResponse> graph(EnrichedTransaction tx) {
        return graph.call(AnalyseRelationshipsRequest.newBuilder().setTransaction(tx).build());
    }
}
