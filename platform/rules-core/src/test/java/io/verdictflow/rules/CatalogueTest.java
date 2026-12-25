package io.verdictflow.rules;

import static io.verdictflow.common.v1.Channel.CHANNEL_AGENT_POS;
import static io.verdictflow.common.v1.Channel.CHANNEL_ATM;
import static io.verdictflow.common.v1.Channel.CHANNEL_BANK_TRANSFER;
import static io.verdictflow.common.v1.Channel.CHANNEL_POS;
import static io.verdictflow.common.v1.Channel.CHANNEL_USSD;
import static org.assertj.core.api.Assertions.assertThat;

import io.verdictflow.common.v1.Channel;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.rules.RuleEvaluator.Outcome;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/** Each rule: one transaction that triggers it and one just under the limit that does not. */
class CatalogueTest {

    private static Consumer<EnrichedTransaction.Builder> tx(Consumer<EnrichedTransaction.Builder> c) {
        return c;
    }

    private static Consumer<EnrichedTransaction.Builder> amount(double naira) {
        return t -> t.getBaseAmountBuilder().setAmountMinor(Math.round(naira * 100));
    }

    private static Consumer<EnrichedTransaction.Builder> mcc(String mcc) {
        return t -> t.getCoreBuilder().getMerchantBuilder().setMcc(mcc);
    }

    private static void transfer(EnrichedTransaction.Builder tx, Channel channel) {
        tx.getCoreBuilder().setChannel(channel).getTransferBuilder().setPayerAccountHash("account-1").setBeneficiaryAccountHash("account-2");
        tx.getBeneficiaryBuilder().setIsNew(false).setAccountAgeDays(900);
        tx.getSimBuilder().setDaysSinceChange(900);
    }

    private static Consumer<EnrichedTransaction.Builder> sim(int daysSinceChange) {
        return t -> {
            transfer(t, CHANNEL_BANK_TRANSFER);
            t.getSimBuilder().setDaysSinceChange(daysSinceChange);
        };
    }

    private static Consumer<EnrichedTransaction.Builder> beneficiary(boolean isNew, int ageDays) {
        return t -> {
            transfer(t, CHANNEL_BANK_TRANSFER);
            t.getBeneficiaryBuilder().setIsNew(isNew).setAccountAgeDays(ageDays);
        };
    }

    private static Consumer<EnrichedTransaction.Builder> metres(int fromRegisteredPlace) {
        return t -> {
            t.getCoreBuilder().setChannel(CHANNEL_AGENT_POS).getAgentBuilder().setAgentId("agent-1");
            t.getTerminalBuilder().setMetersFromRegisteredPlace(fromRegisteredPlace);
        };
    }

    private static Arguments rule(String id, Consumer<EnrichedTransaction.Builder> hit, Map<String, Object> hitFeatures, Consumer<EnrichedTransaction.Builder> miss, Map<String, Object> missFeatures) {
        return Arguments.of(id, hit, hitFeatures, miss, missFeatures);
    }

    static Stream<Arguments> cases() {
        Consumer<EnrichedTransaction.Builder> none = t -> { };
        Consumer<EnrichedTransaction.Builder> atm = t -> t.getCoreBuilder().setChannel(CHANNEL_ATM);
        Consumer<EnrichedTransaction.Builder> pos = t -> t.getCoreBuilder().setChannel(CHANNEL_POS);
        Consumer<EnrichedTransaction.Builder> abroad = t -> {
            t.getCoreBuilder().getMerchantBuilder().setCountry("US");
            t.getCardBuilder().setIsInternational(true);
        };
        // 03:00 in Nigeria
        Consumer<EnrichedTransaction.Builder> night = t -> t.getCoreBuilder().getTransactionTimeBuilder().setSeconds(java.time.Instant.parse("2026-12-28T02:00:00Z").getEpochSecond());
        Consumer<EnrichedTransaction.Builder> ussd = t -> transfer(t, CHANNEL_USSD);
        Consumer<EnrichedTransaction.Builder> newDevice = t -> t.getDeviceBuilder().setIsNewDevice(true);
        return Stream.of(
                rule("WL-001", tx(t -> t.getCoreBuilder().setCardNumberHash("sample-card-confirmed")), Map.of(), tx(t -> t.getCoreBuilder().setCardNumberHash("sample-card-exposed")), Map.of()),
                rule("WL-002", tx(t -> t.getIpBuilder().setIpHash("ip-listed-1")), Map.of(), none, Map.of()),
                rule("VEL-001", none, Map.of("txn_count_10m", 6.0), none, Map.of("txn_count_10m", 5.0)),
                rule("VEL-002", none, Map.of("distinct_merchants_30m", 5.0), none, Map.of("distinct_merchants_30m", 4.0)),
                rule("VEL-003", none, Map.of("amount_sum_24h", 10_000_001.0), tx(t -> t.getCardBuilder().setProductType("CORPORATE")), Map.of("amount_sum_24h", 10_000_001.0)),
                rule("VEL-004", none, Map.of("device_distinct_cards_60m", 4.0), none, Map.of("device_distinct_cards_60m", 3.0)),
                rule("VEL-005", amount(1_000), Map.of("merchant_low_value_cards_10m", 31.0), amount(1_001), Map.of("merchant_low_value_cards_10m", 31.0)),
                rule("AMT-001", amount(5_000_001), Map.of(), amount(5_000_000), Map.of()),
                rule("AMT-002", abroad.andThen(amount(1_000_001)), Map.of(), amount(1_000_001), Map.of()),
                rule("AMT-003", amount(90_000), Map.of(), amount(87_000), Map.of()),
                rule("GEO-001", pos.andThen(abroad), Map.of(), pos.andThen(abroad), Map.of("prev_present_age_s", 72_000.0)),
                rule("GEO-002", atm, Map.of("atm_distinct_countries_60m", 3.0), atm, Map.of("atm_distinct_countries_60m", 2.0)),
                rule("GEO-003", tx(t -> t.getCoreBuilder().getMerchantBuilder().setCountry("XB")), Map.of("is_new_country", true), abroad, Map.of("is_new_country", true)),
                rule("MCC-001", mcc("6051"), Map.of("is_new_mcc", true), mcc("6051"), Map.of()),
                rule("MCC-002", tx(t -> t.getProfileBuilder().setCardAgeDays(119)), Map.of("cash_like_sum_24h", 2_000_001.0), none, Map.of("cash_like_sum_24h", 2_000_001.0)),
                rule("MCC-003", mcc("5732").andThen(amount(250_000)), Map.of("amount_min_24h", 10.0), mcc("5732").andThen(amount(250_000)), Map.of()),
                rule("BEH-001", night.andThen(amount(55_000)), Map.of(), amount(55_000), Map.of()),
                rule("BEH-002", none, Map.of("ecom_share_90d", 0.05, "ecom_count_24h", 4.0), none, Map.of("ecom_count_24h", 4.0)),
                rule("DEV-001", newDevice.andThen(amount(61_000)), Map.of(), newDevice, Map.of()),
                rule("DEV-002", newDevice.andThen(amount(61_000)).andThen(t -> t.getDeviceBuilder().setBrowser("HeadlessChrome/140")), Map.of(),
                        tx(t -> t.getIpBuilder().setIsVpn(true)), Map.of()),
                rule("TRF-001", sim(2).andThen(amount(20_001)), Map.of(), sim(3).andThen(amount(20_001)), Map.of()),
                rule("TRF-002", beneficiary(true, 21).andThen(amount(60_100)), Map.of(), beneficiary(false, 21).andThen(amount(60_100)), Map.of()),
                rule("TRF-003", ussd.andThen(night), Map.of("ussd_count_60m", 3.0), ussd.andThen(night), Map.of("ussd_count_60m", 2.0)),
                rule("TRF-004", beneficiary(true, 89), Map.of("beneficiary_payers_60m", 6.0), beneficiary(true, 90), Map.of("beneficiary_payers_60m", 6.0)),
                rule("TRF-005", ussd, Map.of("near_limit_count_24h", 3.0), ussd, Map.of("near_limit_count_24h", 2.0)),
                rule("TRF-006", ussd, Map.of("ussd_sum_24h", 100_001.0), ussd, Map.of("ussd_sum_24h", 100_000.0)),
                rule("AGT-001", metres(71), Map.of(), metres(70), Map.of()),
                rule("AGT-002", metres(0), Map.of("cash_out_sum_7d", 500_001.0), metres(0), Map.of("cash_out_sum_24h", 100_000.0, "cash_out_sum_7d", 500_000.0)),
                rule("AGT-003", metres(0), Map.of("agent_cash_out_sum_24h", 1_200_001.0), metres(0), Map.of("agent_cash_out_sum_24h", 1_200_000.0)));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("cases")
    void triggersAboveItsLimitAndNotBelow(String id, Consumer<EnrichedTransaction.Builder> hit, Map<String, Object> hitFeatures, Consumer<EnrichedTransaction.Builder> miss, Map<String, Object> missFeatures) {
        assertThat(Sample.ids(Sample.evaluate(hit, hitFeatures))).contains(id);
        assertThat(Sample.ids(Sample.evaluate(miss, missFeatures))).doesNotContain(id);
    }

    @Test
    void everyRuleHasACase() {
        List<String> covered = cases().map(a -> (String) a.get()[0]).sorted().toList();
        List<String> rules = Stream.concat(Sample.RULES.active().stream(), Sample.RULES.shadow().stream()).map(Rule::id).sorted().toList();
        assertThat(covered).isEqualTo(rules).hasSize(29);
    }

    @Test
    void anOrdinaryTransactionTriggersNothing() {
        Outcome o = Sample.evaluate(t -> { }, Map.of());
        assertThat(o.results()).isEmpty();
        assertThat(o.score()).isZero();
        assertThat(o.undecided()).isEmpty();
        assertThat(o.degraded()).isFalse();
    }
}
