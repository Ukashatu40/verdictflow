package io.verdictflow.ingestion;

import static io.verdictflow.ingestion.Payments.ACQUIRER;
import static io.verdictflow.ingestion.Payments.NOW;
import static io.verdictflow.ingestion.Payments.TOKENS_ONLY;
import static io.verdictflow.ingestion.Payments.decision;
import static io.verdictflow.ingestion.Payments.keys;
import static io.verdictflow.ingestion.Payments.order;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.google.protobuf.DebugFormat;
import io.verdictflow.card.CardIdentity;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.common.v1.DecisionAction;
import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.ProfileSummary;
import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.ingestion.adapter.in.grpc.ClientInterceptor;
import io.verdictflow.ingestion.adapter.in.grpc.IngestionGrpcService;
import io.verdictflow.ingestion.adapter.out.metrics.MicrometerSubmissionObserver;
import io.verdictflow.ingestion.application.Cells;
import io.verdictflow.ingestion.application.Client;
import io.verdictflow.ingestion.application.Enrichment;
import io.verdictflow.ingestion.application.Ledger;
import io.verdictflow.ingestion.application.Protection;
import io.verdictflow.ingestion.application.Refused;
import io.verdictflow.ingestion.application.SubmitTransaction;
import io.verdictflow.ingestion.application.Validator;
import io.verdictflow.services.v1.SubmitTransactionRequest;
import io.verdictflow.services.v1.SubmitTransactionResponse;
import io.verdictflow.services.v1.TransactionIngestionServiceGrpc;
import io.verdictflow.services.v1.TransferPayload;
import io.grpc.Metadata;
import io.grpc.inprocess.InProcessChannelBuilder;
import io.grpc.inprocess.InProcessServerBuilder;
import io.grpc.stub.MetadataUtils;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.nio.file.Path;
import java.time.Clock;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.function.UnaryOperator;
import org.junit.jupiter.api.Test;

class SubmitTransactionTest {

    private final SimpleMeterRegistry metrics = new SimpleMeterRegistry();
    private EnrichedTransaction scored;
    private Enrichment enrichment = new NoAnswers();
    private Function<EnrichedTransaction, Optional<RiskDecision>> scoring = tx -> Optional.of(decision(tx, DecisionAction.DECISION_ACTION_AUTO_APPROVE, 120));

    private static class NoAnswers extends NoLookups {
        @Override
        public Optional<DeviceEnrichment> device(String fingerprintId, String ipAddress) {
            throw new IllegalStateException("the provider is down");
        }
    }

    /** Stores nothing. The real one is tested against PostgreSQL. */
    private static final class NoLedger implements Ledger {
        @Override
        public Accepted accept(Intake intake) {
            TransactionCore core = intake.core().toBuilder().setCardNumberHash(CardIdentity.name(intake.card(), Map.of())).build();
            return new Accepted(core, Optional.empty());
        }

        @Override
        public Decision decide(EnrichedTransaction tx, RiskDecision decision, Function<RiskDecision, Decision> summary) {
            return summary.apply(decision);
        }
    }

    private SubmitTransaction service() {
        Path configs = Path.of(System.getProperty("repo.root"), "configs");
        return new SubmitTransaction(new Validator(Cells.markets(configs, "NG")), new Protection(keys(1), keys(9)), new NoLedger(), enrichment, tx -> {
            scored = tx;
            return scoring.apply(tx);
        }, new MicrometerSubmissionObserver(metrics), Executors.newVirtualThreadPerTaskExecutor(), Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private void refused(Client client, UnaryOperator<SubmitTransactionRequest.Builder> change, String message) {
        assertThatThrownBy(() -> service().submit(change.apply(order("r-1")).build(), client)).isInstanceOf(Refused.class).hasMessageContaining(message);
        assertThat(scored).isNull();
    }

    @Test
    void nothingBehindTheBoundaryContainsWhatTheClientSent() {
        service().submit(order("r-1").build(), ACQUIRER);
        assertThat(scored.toString()).doesNotContain(Payments.CARD, "plain", "Plain", "203.0.113.77");
        assertThat(scored.getCore().getCardNumberHash()).startsWith("k1_").hasSize(46);
        assertThat(scored.getCore().getCardBin()).isEqualTo("41111111");
        assertThat(scored.getCore().getCardLast4()).isEqualTo("1111");
        assertThat(scored.getIp().getIpHash()).startsWith("k9_");
        assertThat(scored.getCore().getShippingAddress().getAddressHash()).startsWith("k9_");
    }

    /** toString() of Java shows every field, so a request is never logged. The marks of the contract work in DebugFormat only. */
    @Test
    void theContractMarksWhatADebugPrintHides() {
        SubmitTransactionRequest request = order("r-1").build();
        assertThat(DebugFormat.singleLine().toString(request)).doesNotContain(Payments.CARD, "asha.plain", "Plainstreet", "203.0.113.77").contains("r-1");
        assertThat(request.toString()).as("if this ever changes, the rule above can be relaxed").contains(Payments.CARD);
    }

    @Test
    void theLastDigitsOfATokenAreNotTakenForThoseOfTheCard() {
        service().submit(order("r-1").setNetworkToken(Payments.TOKEN).build(), TOKENS_ONLY);
        assertThat(scored.getCore().getCardLast4()).isEmpty();
    }

    @Test
    void whatIsNotAllowedIsRefusedBeforeItIsStored() {
        refused(TOKENS_ONLY, r -> r, "only send network tokens");
        refused(new Client("x", Set.of(), Set.of("NG")), r -> r.setNetworkToken(Payments.TOKEN), "scope");
        refused(TOKENS_ONLY, r -> r.setNetworkToken(Payments.TOKEN).setMarket("DE"), "not registered");
        refused(ACQUIRER, r -> r.setMarket("DE"), "another region");
    }

    @Test
    void whatIsNotValidIsRefusedWithTheNameOfTheFieldOnly() {
        refused(ACQUIRER, r -> r.setPan("4111111111111112"), "card is missing or not valid");
        refused(ACQUIRER, SubmitTransactionRequest.Builder::clearCard, "card");
        refused(ACQUIRER, r -> r.setChannelReference("a b"), "channel_reference");
        refused(ACQUIRER, r -> r.setAmount(Money.newBuilder().setCurrency("NGN")), "amount");
        refused(ACQUIRER, SubmitTransactionRequest.Builder::clearChannel, "channel");
        refused(ACQUIRER, SubmitTransactionRequest.Builder::clearMerchant, "merchant");
        refused(ACQUIRER, SubmitTransactionRequest.Builder::clearTransactionTime, "transaction_time");
        refused(ACQUIRER, r -> r.setIpAddress("example.org"), "ip_address");
        refused(ACQUIRER, r -> r.setPaymentAccountReference("x"), "payment_account_reference");
        refused(ACQUIRER, r -> r.setDeviceFingerprintId("x".repeat(257)), "device_fingerprint_id");
    }

    @Test
    void aTransferNeedsNoCardAndNoTokenIsStoredAsItCame() {
        service().submit(transfer().build(), ACQUIRER);
        var core = scored.getCore();
        assertThat(core.getTransfer().getPayerAccountHash()).isNotEmpty().isNotEqualTo(core.getTransfer().getBeneficiaryAccountHash());
        assertThat(core.getCardNumberHash()).as("the payer takes the place of the card").isNotEmpty();
        assertThat(core.getCardBin() + core.getCardLast4()).isEmpty();
        assertThat(scored.toString()).doesNotContain("tok-payer").doesNotContain("tok-beneficiary");
        String payer = core.getCardNumberHash();
        service().submit(transfer().setChannelReference("r-2").build(), ACQUIRER);
        assertThat(scored.getCore().getCardNumberHash()).as("the same payer is recognised").isEqualTo(payer);
    }

    @Test
    void anAccountNumberIsRefusedAndNotRepeated() {
        assertThatThrownBy(() -> service().submit(transfer().setTransfer(TransferPayload.newBuilder().setPayerAccountToken("0000000001").setBeneficiaryAccountToken("tok-beneficiary-0001")).build(), ACQUIRER))
                .hasMessageContaining("payer_account_token").hasMessageNotContaining("0000000001");
        refused(ACQUIRER, r -> r.setChannel(Channel.CHANNEL_BANK_TRANSFER), "transfer");
        refused(ACQUIRER, r -> r.setChannel(Channel.CHANNEL_AGENT_POS), "agent");
    }

    private static SubmitTransactionRequest.Builder transfer() {
        return order("r-1").clearCard().clearUpi().setChannel(Channel.CHANNEL_BANK_TRANSFER)
                .setTransfer(TransferPayload.newBuilder().setPayerAccountToken("tok-payer-0000001").setBeneficiaryAccountToken("tok-beneficiary-0001").setBeneficiaryBank("BANK-A"));
    }

    @Test
    void aPaymentGoesOnWithoutTheLookupsAndSaysSo() {
        assertThat(service().submit(order("r-1").build(), ACQUIRER).decision().action()).isEqualTo("AUTO_APPROVE");
        assertThat(scored.getDegradedComponentsList()).containsExactly("profile", "device_risk", "geo", "fx");
        assertThat(scored.getProfile().getIsDefaultProfile()).isTrue();
        assertThat(scored.getDevice().getLookupSkipped()).isTrue();
        assertThat(metrics.counter("enrichment_missing_total", "component", "device_risk").count()).isEqualTo(1);
    }

    @Test
    void withoutADecisionTheClientIsToldToRepeat() {
        scoring = tx -> Optional.empty();
        assertThatThrownBy(() -> service().submit(order("r-1").build(), ACQUIRER)).hasMessageContaining("same channel_reference");
    }

    @Test
    void theAnswerDependsOnWhatTheClientMayRead() throws Exception {
        scoring = tx -> Optional.of(decision(tx, DecisionAction.DECISION_ACTION_STEP_UP_AUTH, 430));
        String name = InProcessServerBuilder.generateName();
        var server = InProcessServerBuilder.forName(name).intercept(new ClientInterceptor()).addService(new IngestionGrpcService(service())).build().start();
        var channel = InProcessChannelBuilder.forName(name).build();
        var stub = TransactionIngestionServiceGrpc.newBlockingStub(channel);
        try {
            SubmitTransactionRequest request = order("r-1").setNetworkToken(Payments.TOKEN).build();
            SubmitTransactionResponse plain = stub.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers("transactions:submit"))).submitTransaction(request);
            assertThat(plain.getStepUpMethod()).isEqualTo("OTP");
            assertThat(plain.hasRiskScore()).isFalse();
            assertThat(stub.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers("transactions:submit risk:read"))).submitTransaction(request).getRiskScore()).isEqualTo(430);
            assertThatThrownBy(() -> stub.submitTransaction(request)).hasMessageContaining("UNAUTHENTICATED");
            assertThatThrownBy(() -> stub.withInterceptors(MetadataUtils.newAttachHeadersInterceptor(headers("risk:read"))).submitTransaction(request)).hasMessageContaining("PERMISSION_DENIED");
        } finally {
            channel.shutdownNow();
            server.shutdownNow();
        }
    }

    private static Metadata headers(String scopes) {
        Metadata m = new Metadata();
        Map.of("x-jwt-client-id", "shop-1", "x-jwt-scope", scopes, "x-jwt-markets", "NG").forEach((k, v) -> m.put(Metadata.Key.of(k, Metadata.ASCII_STRING_MARSHALLER), v));
        return m;
    }
}
