package io.verdictflow.ingestion.adapter.out.enrichment;

import io.verdictflow.client.GuardedCall;
import io.verdictflow.client.ServicePolicies;
import io.verdictflow.common.v1.BeneficiaryEnrichment;
import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.ProfileSummary;
import io.verdictflow.common.v1.SimEnrichment;
import io.verdictflow.common.v1.TerminalEnrichment;
import io.verdictflow.ingestion.application.Enrichment;
import io.verdictflow.services.v1.CustomerProfileServiceGrpc;
import io.verdictflow.services.v1.GetProfileRequest;
import io.verdictflow.services.v1.GetProfileResponse;
import io.grpc.Channel;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.Optional;

/**
 * The lookups that exist. customer-profile is called and falls back while it is not there. The device service and the
 * place of an IP address need a provider, and exchange rates need reference-data, so they report "not available".
 * The same goes for beneficiaries (a service of the bank), SIM changes (the mobile operators) and terminal places.
 */
public final class Lookups implements Enrichment {

    private static final String BASE_CURRENCY = "NGN";

    private final GuardedCall<GetProfileRequest, GetProfileResponse> profiles;

    public Lookups(Channel customerProfile, ServicePolicies policies, MeterRegistry metrics) {
        this.profiles = new GuardedCall<>(customerProfile, CustomerProfileServiceGrpc.getGetProfileMethod(), policies, metrics);
    }

    @Override
    public Optional<ProfileSummary> profile(String cardRef) {
        return profiles.call(GetProfileRequest.newBuilder().setCardNumberHash(cardRef).build()).map(GetProfileResponse::getProfile);
    }

    @Override
    public Optional<DeviceEnrichment> device(String fingerprintId, String ipAddress) {
        return Optional.empty();
    }

    @Override
    public Optional<IpEnrichment> location(String ipAddress) {
        return Optional.empty();
    }

    @Override
    public Optional<BeneficiaryEnrichment> beneficiary(String payerRef, String beneficiaryRef) {
        return Optional.empty();
    }

    @Override
    public Optional<SimEnrichment> sim(String payerRef) {
        return Optional.empty();
    }

    @Override
    public Optional<TerminalEnrichment> terminal(String terminalId, double latitude, double longitude) {
        return Optional.empty();
    }

    @Override
    public Optional<Money> inBaseCurrency(Money amount) {
        return amount.getCurrency().equals(BASE_CURRENCY) ? Optional.of(amount) : Optional.empty();
    }
}
