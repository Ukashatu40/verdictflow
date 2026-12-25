package io.verdictflow.ingestion;

import io.verdictflow.common.v1.BeneficiaryEnrichment;
import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.ProfileSummary;
import io.verdictflow.common.v1.SimEnrichment;
import io.verdictflow.common.v1.TerminalEnrichment;
import io.verdictflow.ingestion.application.Enrichment;
import java.util.Optional;

/** Nobody answers. A test overrides the lookups that it needs. */
class NoLookups implements Enrichment {

    @Override
    public Optional<ProfileSummary> profile(String cardRef) {
        return Optional.empty();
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
    public Optional<Money> inBaseCurrency(Money amount) {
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
}
