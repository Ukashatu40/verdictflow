package io.verdictflow.ingestion.application;

import io.verdictflow.common.v1.DeviceEnrichment;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.ProfileSummary;
import java.util.Optional;

/** What is looked up for a payment. Empty means not available; the payment goes on without it. */
public interface Enrichment {

    Optional<ProfileSummary> profile(String cardRef);

    Optional<DeviceEnrichment> device(String fingerprintId, String ipAddress);

    /** Place and kind of the address, without its hash. */
    Optional<IpEnrichment> location(String ipAddress);

    Optional<Money> inBaseCurrency(Money amount);
}
