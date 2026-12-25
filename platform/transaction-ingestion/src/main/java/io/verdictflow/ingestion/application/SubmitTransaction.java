package io.verdictflow.ingestion.application;

import io.verdictflow.card.CardNumber;
import io.verdictflow.common.v1.BeneficiaryEnrichment;
import io.verdictflow.common.v1.CardEnrichment;
import io.verdictflow.common.v1.DecisionAction;
import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.ProfileSummary;
import io.verdictflow.common.v1.SimEnrichment;
import io.verdictflow.common.v1.TerminalEnrichment;
import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.ingestion.application.Ledger.Accepted;
import io.verdictflow.ingestion.application.Ledger.Decision;
import io.verdictflow.ingestion.application.Refused.Reason;
import io.verdictflow.services.v1.SubmitTransactionRequest;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.function.Supplier;

/**
 * Steps TP1, TP2, TP6 and TP7 of the Transaction Processing Saga: check, protect, store, enrich, ask for the decision,
 * store it, answer.
 *
 * <p>A payment is stored before anything else happens to it. If this pod dies in the middle, the client repeats the same
 * reference, the stored payment is found, and the work goes on with the same transaction id. risk-scoring counts an id
 * only once, so a repeated payment does not look like a second one.
 */
public final class SubmitTransaction {

    /** replay: the answer was given before. */
    public record Answer(String transactionId, Decision decision, boolean replay) {}

    private final Validator validator;
    private final Protection protection;
    private final Ledger ledger;
    private final Enrichment enrichment;
    private final Scoring scoring;
    private final SubmissionObserver observer;
    private final Executor executor;
    private final Clock clock;

    public SubmitTransaction(Validator validator, Protection protection, Ledger ledger, Enrichment enrichment, Scoring scoring, SubmissionObserver observer, Executor executor, Clock clock) {
        this.validator = validator;
        this.protection = protection;
        this.ledger = ledger;
        this.enrichment = enrichment;
        this.scoring = scoring;
        this.observer = observer;
        this.executor = executor;
        this.clock = clock;
    }

    public Answer submit(SubmitTransactionRequest request, Client client) {
        long start = System.nanoTime();
        String result = "ERROR";
        try {
            Answer answer = process(request, client);
            result = answer.replay() ? "REPLAY" : answer.decision().action();
            if (!answer.replay()) {
                observer.decided(client.id(), result);
            }
            return answer;
        } catch (Refused e) {
            result = e.reason().name();
            throw e;
        } finally {
            observer.finished(result, System.nanoTime() - start);
        }
    }

    private Answer process(SubmitTransactionRequest request, Client client) {
        Instant now = clock.instant();
        Optional<CardNumber> card = validator.check(request, client, now);
        String ipHash = request.getIpAddress().isEmpty() ? "" : protection.ipHash(request.getIpAddress());
        Accepted accepted = ledger.accept(protection.protect(request, card, client, now));
        TransactionCore core = accepted.core();
        if (accepted.decision().isPresent()) {
            return new Answer(core.getTransactionId(), accepted.decision().get(), true);
        }
        EnrichedTransaction tx = enrich(core, request, ipHash);
        RiskDecision decision = scoring.decide(tx).orElseThrow(() -> new Refused(Reason.UNAVAILABLE, "no decision, repeat with the same channel_reference"));
        return new Answer(core.getTransactionId(), ledger.decide(tx, decision, SubmitTransaction::summary), false);
    }

    private static Decision summary(RiskDecision d) {
        return new Decision(d.getAction().name().substring("DECISION_ACTION_".length()), d.getRiskScore(), Instant.ofEpochSecond(d.getDecidedAt().getSeconds(), d.getDecidedAt().getNanos()));
    }

    public static DecisionAction action(Decision d) {
        return DecisionAction.valueOf("DECISION_ACTION_" + d.action());
    }

    /** All lookups at the same time. Each has its own deadline; what does not arrive is named in degraded_components. */
    private EnrichedTransaction enrich(TransactionCore core, SubmitTransactionRequest request, String ipHash) {
        var profile = ask(() -> enrichment.profile(core.getCardNumberHash()));
        var device = ask(() -> request.getDeviceFingerprintId().isBlank() ? Optional.empty() : enrichment.device(request.getDeviceFingerprintId(), request.getIpAddress()));
        var location = ask(() -> request.getIpAddress().isEmpty() ? Optional.empty() : enrichment.location(request.getIpAddress()));
        boolean transfer = core.hasTransfer();
        boolean located = request.getAgent().hasTerminalLatitude();
        var beneficiary = ask(() -> transfer ? enrichment.beneficiary(core.getCardNumberHash(), core.getTransfer().getBeneficiaryAccountHash()) : Optional.empty());
        var sim = ask(() -> transfer ? enrichment.sim(core.getCardNumberHash()) : Optional.empty());
        var terminal = ask(() -> located ? enrichment.terminal(core.getMerchant().getTerminalId(), request.getAgent().getTerminalLatitude(), request.getAgent().getTerminalLongitude()) : Optional.empty());
        EnrichedTransaction.Builder tx = EnrichedTransaction.newBuilder().setCore(core)
                .setCard(CardEnrichment.newBuilder().setIssuingCountry(core.getMarket()).setIsInternational(!core.getMarket().equals(core.getMerchant().getCountry())));
        tx.setProfile(profile.join().orElseGet(() -> missing(tx, "profile", ProfileSummary.newBuilder().setIsDefaultProfile(true).build())));
        if (!request.getDeviceFingerprintId().isBlank()) {
            tx.setDevice(device.join().orElseGet(() -> missing(tx, "device_risk", DeviceEnrichment.newBuilder().setLookupSkipped(true).build())));
        }
        if (!ipHash.isEmpty()) {
            tx.setIp(location.join().orElseGet(() -> missing(tx, "geo", IpEnrichment.getDefaultInstance())).toBuilder().setIpHash(ipHash));
        }
        if (transfer) {
            tx.setBeneficiary(beneficiary.join().orElseGet(() -> missing(tx, "beneficiary", BeneficiaryEnrichment.newBuilder().setLookupSkipped(true).build())));
            tx.setSim(sim.join().orElseGet(() -> missing(tx, "sim", SimEnrichment.newBuilder().setLookupSkipped(true).build())));
        }
        if (core.hasAgent()) {
            tx.setTerminal(terminal.join().orElseGet(() -> missing(tx, "terminal", TerminalEnrichment.newBuilder().setLookupSkipped(true).build())));
        }
        enrichment.inBaseCurrency(core.getAmount()).ifPresentOrElse(tx::setBaseAmount, () -> missing(tx, "fx", null));
        return tx.build();
    }

    private <T> T missing(EnrichedTransaction.Builder tx, String component, T instead) {
        tx.addDegradedComponents(component);
        observer.missing(component);
        return instead;
    }

    private <T> CompletableFuture<Optional<T>> ask(Supplier<Optional<T>> lookup) {
        return CompletableFuture.supplyAsync(lookup, executor).exceptionally(error -> Optional.empty());
    }
}
