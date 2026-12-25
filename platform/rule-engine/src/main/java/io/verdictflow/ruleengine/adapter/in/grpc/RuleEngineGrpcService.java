package io.verdictflow.ruleengine.adapter.in.grpc;

import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.observe.SpanAttributes;
import io.verdictflow.ruleengine.application.EvaluateTransaction;
import io.verdictflow.rules.RuleEvaluator.Outcome;
import io.verdictflow.services.v1.EvaluateRequest;
import io.verdictflow.services.v1.EvaluateResponse;
import io.verdictflow.services.v1.RuleEngineServiceGrpc;
import io.grpc.Status;
import io.grpc.stub.StreamObserver;
import java.time.Instant;

/** Checks the request, calls the use case and maps its result to the contract. */
public final class RuleEngineGrpcService extends RuleEngineServiceGrpc.RuleEngineServiceImplBase {

    private final EvaluateTransaction useCase;

    public RuleEngineGrpcService(EvaluateTransaction useCase) {
        this.useCase = useCase;
    }

    @Override
    public void evaluate(EvaluateRequest request, StreamObserver<EvaluateResponse> observer) {
        TransactionCore core = request.getTransaction().getCore();
        if (core.getTransactionId().isEmpty() || core.getCardNumberHash().isEmpty() || !core.hasReceivedAt()) {
            observer.onError(Status.INVALID_ARGUMENT.withDescription("transaction_id, card_number_hash and received_at are required").asRuntimeException());
            return;
        }
        Instant receivedAt = Instant.ofEpochSecond(core.getReceivedAt().getSeconds(), core.getReceivedAt().getNanos());
        EvaluateTransaction.Result result = useCase.evaluate(request.getTransaction(), receivedAt);
        SpanAttributes.set(SpanAttributes.RULE_SET_VERSION, result.ruleSetVersion());
        SpanAttributes.set(SpanAttributes.RULES_TRIGGERED, result.outcome().results().stream().filter(r -> r.getTriggered()).map(r -> r.getRuleId()).toList());
        observer.onNext(response(result));
        observer.onCompleted();
        result.shadowWork().run();
    }

    private static EvaluateResponse response(EvaluateTransaction.Result result) {
        Outcome o = result.outcome();
        return EvaluateResponse.newBuilder().setRuleScore(o.score()).addAllResults(o.results()).setRulesEvaluated(o.rulesEvaluated()).setRuleSetVersion(result.ruleSetVersion())
                .setShortCircuited(o.shortCircuited()).setTotalEvalMicros((int) (o.nanos() / 1000)).setBlockRequested(o.blockRequested()).setStepUpRequested(o.stepUpRequested())
                .setDegraded(o.degraded()).addAllMissingFeatures(o.missingFeatures()).build();
    }
}
