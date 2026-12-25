package io.verdictflow.features;

import static io.verdictflow.common.v1.Channel.CHANNEL_AGENT_POS;
import static io.verdictflow.common.v1.Channel.CHANNEL_ATM;
import static io.verdictflow.common.v1.Channel.CHANNEL_BANK_TRANSFER;
import static io.verdictflow.common.v1.Channel.CHANNEL_ECOMMERCE;
import static io.verdictflow.common.v1.Channel.CHANNEL_POS;
import static io.verdictflow.common.v1.Channel.CHANNEL_USSD;
import static io.verdictflow.features.Transactions.transfer;
import static io.verdictflow.features.Transactions.tx;
import static org.assertj.core.api.Assertions.assertThat;

import io.verdictflow.common.v1.EnrichedTransaction;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;

class InMemoryWindowsTest {

    private final FeatureRegistry registry = FeatureRegistry.load(Path.of(System.getProperty("repo.root"), "configs/features/windows.yaml"));
    private final InMemoryWindows windows = new InMemoryWindows(registry);

    private Map<String, Object> record(EnrichedTransaction tx) {
        return windows.apply(tx, true, registry.features());
    }

    @Test
    void aBurstSeesItself() {
        for (int i = 1; i <= 6; i++) {
            assertThat(record(tx("t" + i, "c1", i, 10, CHANNEL_POS, "m1", "NG"))).containsEntry("txn_count_10m", (double) i);
        }
    }

    @Test
    void recordingTwiceCountsOnce() {
        EnrichedTransaction t = tx("t1", "c1", 0, 10, CHANNEL_POS, "m1", "NG");
        record(t);
        assertThat(record(t)).containsEntry("txn_count_10m", 1.0).containsEntry("amount_sum_24h", 10.0);
    }

    @Test
    void theWindowExcludesItsLowerBound() {
        record(tx("t1", "c1", 0, 10, CHANNEL_POS, "m1", "NG"));
        assertThat(record(tx("t2", "c1", 599, 10, CHANNEL_POS, "m1", "NG"))).containsEntry("txn_count_10m", 2.0);
        assertThat(record(tx("t3", "c1", 600, 10, CHANNEL_POS, "m1", "NG"))).containsEntry("txn_count_10m", 2.0);
    }

    @Test
    void aLateReaderSeesTheWindowAsItWas() {
        EnrichedTransaction first = tx("t1", "c1", 0, 10, CHANNEL_POS, "m1", "NG");
        record(first);
        record(tx("t2", "c1", 5, 10, CHANNEL_POS, "m2", "NG"));
        assertThat(windows.apply(first, false, registry.features())).containsEntry("txn_count_10m", 1.0);
    }

    @Test
    void streamsKeepOnlyWhatTheirFilterAccepts() {
        record(tx("t1", "c1", 0, 5000, CHANNEL_ATM, "m1", "NG"));
        record(tx("t2", "c1", 60, 5000, CHANNEL_ATM, "m2", "TH"));
        record(tx("t3", "c1", 90, 5000, CHANNEL_POS, "m3", "SG"));
        assertThat(record(tx("t4", "c1", 120, 5000, CHANNEL_ATM, "m4", "RU"))).containsEntry("atm_distinct_countries_60m", 3.0);
    }

    @Test
    void enumerationAtAMerchantCountsCardsAndIgnoresNormalPayments() {
        for (int i = 0; i < 40; i++) {
            record(tx("low" + i, "card" + i, i, 1, CHANNEL_ECOMMERCE, "shop", "NG"));
            record(tx("normal" + i, "other" + i, i, 9_000, CHANNEL_ECOMMERCE, "shop", "NG"));
        }
        assertThat(record(tx("last", "card-x", 41, 1, CHANNEL_ECOMMERCE, "shop", "NG"))).containsEntry("merchant_low_value_cards_10m", 41.0);
    }

    @Test
    void previousDescribesTheTransactionBefore() {
        Map<String, Object> first = record(tx("t1", "c1", 0, 10, CHANNEL_POS, "m1", "NG"));
        assertThat(first).doesNotContainKeys("prev_present_country", "prev_present_age_s");
        assertThat(record(tx("t2", "c1", 1800, 10, CHANNEL_POS, "m2", "US")))
                .containsEntry("prev_present_country", "NG").containsEntry("prev_present_age_s", 1800.0);
    }

    @Test
    void anUnknownAmountIsCountedButNotSummed() {
        record(tx("t1", "c1", 0, 10, CHANNEL_POS, "m1", "NG"));
        EnrichedTransaction unknown = tx("t2", "c1", 1, 0, CHANNEL_POS, "m1", "NG").toBuilder().clearBaseAmount().build();
        assertThat(record(unknown)).containsEntry("txn_count_10m", 2.0).containsEntry("amount_sum_24h", 10.0).containsEntry("amount_min_24h", 10.0);
    }

    @Test
    void theCapKeepsTheNewestEntries() {
        for (int i = 0; i < 700; i++) {
            record(tx("t" + i, "c1", i / 10, 10, CHANNEL_POS, "m1", "NG"));
        }
        assertThat(record(tx("last", "c1", 71, 10, CHANNEL_POS, "m1", "NG"))).containsEntry("txn_count_10m", 500.0);
    }

    @Test
    void aBeneficiaryCountsItsPayersAndASavingsGroupIsAsBigAsAScam() {
        for (int i = 0; i < 7; i++) {
            record(transfer("t" + i, "payer-" + i, "collector", i, 5_000, CHANNEL_BANK_TRANSFER));
        }
        assertThat(record(transfer("again", "payer-0", "collector", 8, 5_000, CHANNEL_USSD))).containsEntry("beneficiary_payers_60m", 7.0);
        assertThat(record(transfer("other", "payer-0", "somebody", 9, 5_000, CHANNEL_USSD))).containsEntry("beneficiary_payers_60m", 1.0).containsEntry("ussd_count_60m", 2.0);
    }

    @Test
    void onlyPaymentsJustBelowTheLimitAreCounted() {
        int second = 0;
        for (double naira : new double[] {89_999, 90_000, 99_999, 100_001}) {
            record(transfer("t" + second, "payer", "somebody", second++, naira, CHANNEL_BANK_TRANSFER));
        }
        assertThat(record(transfer("last", "payer", "somebody", second, 100_000, CHANNEL_USSD))).containsEntry("near_limit_count_24h", 3.0);
    }

    @Test
    void cashAtAgentsIsSummedForAWeekAndPerAgent() {
        record(transfer("t1", "card-1", "", 0, 60_000, CHANNEL_AGENT_POS));
        Map<String, Object> later = record(transfer("t2", "card-1", "", 3 * 86_400, 50_000, CHANNEL_AGENT_POS));
        assertThat(later).containsEntry("cash_out_sum_24h", 50_000.0).containsEntry("cash_out_sum_7d", 110_000.0);
        assertThat(record(transfer("t3", "card-2", "", 3 * 86_400 + 1, 40_000, CHANNEL_AGENT_POS))).containsEntry("agent_cash_out_sum_24h", 90_000.0).containsEntry("cash_out_sum_7d", 40_000.0);
    }
}
