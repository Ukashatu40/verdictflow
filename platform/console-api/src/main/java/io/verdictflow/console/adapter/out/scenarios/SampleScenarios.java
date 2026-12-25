package io.verdictflow.console.adapter.out.scenarios;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.common.v1.EntryMode;
import io.verdictflow.console.application.Scenario;
import io.verdictflow.console.application.Scenario.Play;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.IntStream;

/** Stories with invented cards, people and shops. Each run uses new ones, so runs do not disturb each other. */
public final class SampleScenarios {

    private static final Map<String, Object> KNOWN = Map.of("is_new_country", false, "is_new_mcc", false, "ecom_share_90d", 0.6);

    private static final Map<String, String> SHOPS = Map.of("5411", "Example Groceries", "5732", "Example Electronics", "5999", "Example Gifts", "4829", "Example Transfers");

    private final Clock clock;

    public SampleScenarios(Clock clock) {
        this.clock = clock;
    }

    public List<Scenario> all() {
        return List.of(
                new Scenario("ordinary", "An ordinary purchase", "A customer buys groceries online with their usual phone.", this::ordinary),
                new Scenario("new-phone", "A large purchase from a new phone", "A new phone spends four times the usual amount. It may be the customer, so a person looks at it.", this::newPhone),
                new Scenario("account-takeover", "Account takeover", "A new phone behind a VPN spends ten times the usual amount.", this::takeover),
                new Scenario("card-testing", "Card testing", "A bot tries stolen cards with tiny payments at one shop.", this::cardTesting));
    }

    private Play ordinary() {
        String card = id("card");
        return new Play(Map.of(card, KNOWN), List.of(), online(card, "device-" + card, 180_000, "5411", clock.instant()).build());
    }

    private Play newPhone() {
        String card = id("card");
        EnrichedTransaction.Builder tx = online(card, id("device"), 560_000, "5732", clock.instant());
        tx.getDeviceBuilder().setIsNewDevice(true).setFingerprintMatchScore(0.3f);
        return new Play(Map.of(card, KNOWN), List.of(), tx.build());
    }

    private Play takeover() {
        String card = id("card");
        EnrichedTransaction.Builder tx = online(card, id("device"), 1_900_000, "5732", clock.instant());
        tx.getDeviceBuilder().setIsNewDevice(true).setFingerprintMatchScore(0.2f);
        tx.getIpBuilder().setIsVpn(true);
        return new Play(Map.of(card, KNOWN), List.of(), tx.build());
    }

    private Play cardTesting() {
        String device = id("bot");
        String shop = id("shop");
        Instant now = clock.instant();
        Map<String, Map<String, Object>> cards = new HashMap<>();
        List<EnrichedTransaction> all = IntStream.range(0, 35).mapToObj(i -> {
            String card = id("card");
            cards.put(card, KNOWN);
            EnrichedTransaction.Builder tx = online(card, device, 500, "5999", now.minus(Duration.ofSeconds(4L * (34 - i))));
            tx.getCoreBuilder().getMerchantBuilder().setMerchantId(shop);
            tx.getDeviceBuilder().setIsNewDevice(true).setBrowser("HeadlessChrome/140").setFingerprintMatchScore(0.1f);
            return tx.build();
        }).toList();
        return new Play(cards, all.subList(0, 34), all.getLast());
    }

    private static EnrichedTransaction.Builder online(String card, String device, long amountMinor, String mcc, Instant at) {
        Timestamp time = Timestamp.newBuilder().setSeconds(at.getEpochSecond()).build();
        EnrichedTransaction.Builder tx = EnrichedTransaction.newBuilder();
        tx.getCoreBuilder().setTransactionId(UUID.randomUUID().toString()).setCardNumberHash(card).setChannel(Channel.CHANNEL_ECOMMERCE).setEntryMode(EntryMode.ENTRY_MODE_ONLINE)
                .setMarket("IN").setCardBin("400000").setCardLast4(String.format("%04d", ThreadLocalRandom.current().nextInt(10_000))).setTransactionTime(time).setReceivedAt(time).setDeviceFingerprintHash(device);
        tx.getCoreBuilder().getAmountBuilder().setAmountMinor(amountMinor).setCurrency("INR");
        tx.getCoreBuilder().getMerchantBuilder().setMerchantId("shop-" + mcc).setName(SHOPS.get(mcc)).setMcc(mcc).setCountry("IN").setCity("Pune");
        tx.getBaseAmountBuilder().setAmountMinor(amountMinor).setCurrency("INR");
        tx.getProfileBuilder().setCustomerHash("customer-" + card).setAccountHash("account-" + card).setHomeCountry("IN").setCardAgeDays(900).setAvgAmount90DMinor(180_000).setStddevAmount90DMinor(90_000)
                .addAllUsualHours(IntStream.range(0, 24).boxed().toList());
        tx.getDeviceBuilder().setBrowser("Chrome").setFingerprintMatchScore(0.97f);
        tx.getIpBuilder().setIpHash("ip-" + device).setCountry("IN");
        tx.getCardBuilder().setIssuingCountry("IN").setProductType("CLASSIC");
        return tx;
    }

    private static String id(String kind) {
        return kind + "-" + UUID.randomUUID();
    }
}
