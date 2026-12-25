package io.verdictflow.ingestion.adapter.out.grpc;

import io.verdictflow.client.GuardedCall;
import io.verdictflow.client.ServicePolicies;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.ingestion.application.Scoring;
import io.verdictflow.services.v1.ComputeScoreRequest;
import io.verdictflow.services.v1.ComputeScoreResponse;
import io.verdictflow.services.v1.RiskScoringServiceGrpc;
import io.grpc.Channel;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.Optional;

public final class ScoringClient implements Scoring {

    private final GuardedCall<ComputeScoreRequest, ComputeScoreResponse> call;

    public ScoringClient(Channel channel, ServicePolicies policies, MeterRegistry metrics) {
        this.call = new GuardedCall<>(channel, RiskScoringServiceGrpc.getComputeScoreMethod(), policies, metrics);
    }

    @Override
    public Optional<RiskDecision> decide(EnrichedTransaction tx) {
        return call.call(ComputeScoreRequest.newBuilder().setTransaction(tx).build()).map(ComputeScoreResponse::getDecision);
    }
}
