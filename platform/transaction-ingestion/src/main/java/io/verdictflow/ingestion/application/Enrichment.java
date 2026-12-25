package io.verdictflow.ingestion.application;

import io.verdictflow.common.v1.BeneficiaryEnrichment;
import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.ProfileSummary;
import io.verdictflow.common.v1.SimEnrichment;
import io.verdictflow.common.v1.TerminalEnrichment;
import java.util.Optional;

/** What is looked up for a payment. Empty means not available; the payment goes on without it. */
public interface Enrichment {

    Optional<ProfileSummary> profile(String cardRef);

    Optional<DeviceEnrichment> device(String fingerprintId, String ipAddress);

    /** Place and kind of the address, without its hash. */
    Optional<IpEnrichment> location(String ipAddress);

    /** Whether the customer paid this account before, and how old it is. */
    Optional<BeneficiaryEnrichment> beneficiary(String payerRef, String beneficiaryRef);

    /** From the mobile operator: when the SIM card behind the customer's number was last replaced. */
    Optional<SimEnrichment> sim(String payerRef);

    /** How far the terminal is from the place it is registered for. */
    Optional<TerminalEnrichment> terminal(String terminalId, double latitude, double longitude);

    Optional<Money> inBaseCurrency(Money amount);
}
