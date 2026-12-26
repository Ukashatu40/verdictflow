package io.verdictflow.console.adapter.out.scenarios;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.common.v1.EntryMode;
import io.verdictflow.console.application.Scenario;
import io.verdictflow.console.application.Scenario.Play;
import io.verdictflow.console.application.Scenario.Words;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.IntFunction;
import java.util.function.Supplier;
import java.util.stream.IntStream;
import java.util.random.RandomGenerator;
import java.util.stream.Stream;

/**
 * What happens in each story of configs/demo/stories.yaml, with invented cards, accounts, people, shops and banks. Each run
 * uses new ones, so runs do not disturb each other. Amounts are in kobo.
 *
 * <p>The models know the hour, so a purchase at night scores higher than the same one at noon. A story must end the same way for
 * every visitor: the customer's clock shows the hour of the story, whatever time it is now. The windows of the platform count on
 * its own clock (received_at) and do not notice.
 */
public final class SampleScenarios {

    private static final Map<String, Object> KNOWN = Map.of("is_new_country", false, "is_new_mcc", false, "ecom_share_90d", 0.6);
    private static final long NAIRA = 100;
    private static final long USUAL = 18_000 * NAIRA;
    private static final LocalTime DAY = LocalTime.of(13, 0);
    private static final LocalTime NIGHT = LocalTime.of(2, 30);

    private static final Map<String, String> SHOPS = Map.of("5411", "Example Groceries", "5732", "Example Electronics", "5999", "Example Gifts", "6010", "Example Agent", "6012", "Example Bank",
            "5912", "Example Pharmacy", "5541", "Example Fuel", "5812", "Example Kitchen", "5651", "Example Fashion", "5942", "Example Books");

    /** What people buy every day: the kind of shop, and the smallest and largest amount in naira. The amounts are ASSUMED. */
    private record Habit(String mcc, int from, int to) {}

    private static final List<Habit> HABITS = List.of(new Habit("5411", 3_000, 32_000), new Habit("5912", 1_500, 18_000), new Habit("5541", 8_000, 35_000), new Habit("5812", 2_500, 16_000), new Habit("5651", 9_000, 38_000), new Habit("5942", 2_000, 14_000));

    private final Clock clock;

    public SampleScenarios(Clock clock) {
        this.clock = clock;
    }

    /** {@code texts}: story id to language to words. Texts without a story, or a story without texts, stop the start. */
    public List<Scenario> all(Map<String, Map<String, Words>> texts) {
        Map<String, Supplier<Play>> plays = new LinkedHashMap<>();
        plays.put("ordinary", this::ordinary);
        plays.put("savings-group", this::savingsGroup);
        plays.put("new-phone", this::newPhone);
        plays.put("sim-swap", this::simSwap);
        plays.put("transfer-scam", this::transferScam);
        plays.put("mule-account", this::muleAccount);
        plays.put("ussd-night", this::ussdNight);
        plays.put("pos-agent", this::posAgent);
        plays.put("account-takeover", this::takeover);
        plays.put("card-testing", this::cardTesting);
        if (!plays.keySet().equals(texts.keySet())) {
            throw new IllegalArgumentException("the stories " + plays.keySet() + " and their texts " + texts.keySet() + " differ");
        }
        return plays.entrySet().stream().map(e -> {
            LocalTime hour = e.getKey().equals("ussd-night") ? NIGHT : DAY;
            return new Scenario(e.getKey(), texts.get(e.getKey()), () -> at(hour, e.getValue().get()));
        }).toList();
    }

    /** One payment as people make them all day: a known customer with their own phone, in the middle of the day. */
    public Play everyday(RandomGenerator random) {
        String card = id("card");
        Instant now = clock.instant();
        int kind = random.nextInt(10);
        EnrichedTransaction.Builder tx;
        if (kind < 6) {
            Habit habit = HABITS.get(random.nextInt(HABITS.size()));
            tx = online(card, "device-" + card, naira(random, habit.from, habit.to), habit.mcc, now);
        } else if (kind < 8) {
            tx = transfer(card, id("account"), naira(random, 2_000, 30_000), 1_200, false, Channel.CHANNEL_BANK_TRANSFER, now);
        } else if (kind == 8) {
            tx = transfer(card, id("account"), naira(random, 500, 10_000), 1_200, false, Channel.CHANNEL_USSD, now);
        } else {
            String agent = id("agent");
            tx = payment(card, naira(random, 2_000, 20_000), "6010", now);
            tx.getCoreBuilder().setChannel(Channel.CHANNEL_AGENT_POS).setEntryMode(EntryMode.ENTRY_MODE_CHIP).getAgentBuilder().setAgentId(agent);
            tx.getCoreBuilder().getMerchantBuilder().setMerchantId(agent).setTerminalId("pos-" + agent);
            tx.getTerminalBuilder().setMetersFromRegisteredPlace(3);
        }
        return at(DAY, new Play(Map.of(card, KNOWN), List.of(), tx.build()));
    }

    /** A whole number of hundreds, as most prices are. In kobo. */
    private static long naira(RandomGenerator random, int from, int to) {
        return random.nextInt(from / 100, to / 100 + 1) * 100L * NAIRA;
    }

    /** Moves the customer's clock so that the payment to decide happens at {@code hour} in Lagos, and the whole story to one town. */
    private static Play at(LocalTime hour, Play play) {
        Instant now = Instant.ofEpochSecond(play.payment().getCore().getReceivedAt().getSeconds());
        Duration shift = Duration.between(now, now.atZone(ZoneId.of("Africa/Lagos")).with(hour).toInstant());
        String town = Towns.any(ThreadLocalRandom.current());
        return new Play(play.cards(), play.before().stream().map(tx -> moved(tx, shift, town)).toList(), moved(play.payment(), shift, town));
    }

    private static EnrichedTransaction moved(EnrichedTransaction tx, Duration shift, String town) {
        EnrichedTransaction.Builder copy = tx.toBuilder();
        copy.getCoreBuilder().getTransactionTimeBuilder().setSeconds(tx.getCore().getReceivedAt().getSeconds() + shift.toSeconds());
        copy.getCoreBuilder().getMerchantBuilder().setCity(town);
        return copy.build();
    }

    private Play ordinary() {
        String card = id("card");
        return new Play(Map.of(card, KNOWN), List.of(), online(card, "device-" + card, USUAL, "5411", clock.instant()).build());
    }

    private Play newPhone() {
        String card = id("card");
        EnrichedTransaction.Builder tx = online(card, id("device"), 60_000 * NAIRA, "5732", clock.instant());
        tx.getDeviceBuilder().setIsNewDevice(true).setFingerprintMatchScore(0.3f);
        return new Play(Map.of(card, KNOWN), List.of(), tx.build());
    }

    private Play takeover() {
        String card = id("card");
        EnrichedTransaction.Builder tx = online(card, id("device"), 190_000 * NAIRA, "5732", clock.instant());
        tx.getDeviceBuilder().setIsNewDevice(true).setFingerprintMatchScore(0.2f);
        tx.getIpBuilder().setIsVpn(true);
        return new Play(Map.of(card, KNOWN), List.of(), tx.build());
    }

    private Play cardTesting() {
        String device = id("bot");
        String shop = id("shop");
        return crowd(35, i -> {
            EnrichedTransaction.Builder tx = online(id("card"), device, 50 * NAIRA, "5999", ago(4L * (34 - i)));
            tx.getCoreBuilder().getMerchantBuilder().setMerchantId(shop);
            tx.getDeviceBuilder().setIsNewDevice(true).setBrowser("HeadlessChrome/140").setFingerprintMatchScore(0.1f);
            return tx;
        });
    }

    /** Twelve people pay one old account. Many payers alone must not be suspicious. */
    private Play savingsGroup() {
        String collector = id("account");
        return crowd(12, i -> transfer(id("card"), collector, 10_000 * NAIRA, 1500, false, Channel.CHANNEL_BANK_TRANSFER, ago(180L * (11 - i))));
    }

    private Play simSwap() {
        String card = id("card");
        String mule = id("account");
        String device = id("device");
        List<EnrichedTransaction> all = IntStream.range(0, 3).mapToObj(i -> {
            EnrichedTransaction.Builder tx = transfer(card, mule, 150_000 * NAIRA, 25, i == 0, Channel.CHANNEL_BANK_TRANSFER, ago(420L * (2 - i)));
            tx.getSimBuilder().setDaysSinceChange(1);
            tx.getCoreBuilder().setDeviceFingerprintHash(device);
            tx.getDeviceBuilder().setIsNewDevice(true).setFingerprintMatchScore(0.2f);
            return tx.build();
        }).toList();
        return new Play(Map.of(card, KNOWN), all.subList(0, 2), all.getLast());
    }

    /** The customer's own phone and PIN. Only the beneficiary and the amount are unusual. */
    private Play transferScam() {
        String card = id("card");
        return new Play(Map.of(card, KNOWN), List.of(), transfer(card, id("account"), 60_000 * NAIRA, 21, true, Channel.CHANNEL_BANK_TRANSFER, clock.instant()).build());
    }

    private Play muleAccount() {
        String mule = id("account");
        String boss = id("account");
        Play victims = crowd(8, i -> transfer(id("card"), mule, 70_000 * NAIRA, 21, true, Channel.CHANNEL_BANK_TRANSFER, ago(200L * (7 - i))));
        String card = id("card");
        EnrichedTransaction.Builder onward = transfer(card, boss, 200_000 * NAIRA, 300, false, Channel.CHANNEL_BANK_TRANSFER, ago(60));
        onward.getCoreBuilder().getTransferBuilder().setPayerAccountHash(mule);
        Map<String, Map<String, Object>> cards = new HashMap<>(victims.cards());
        cards.put(card, KNOWN);
        return new Play(cards, Stream.concat(victims.before().stream(), Stream.of(onward.build())).toList(), victims.payment());
    }

    private Play ussdNight() {
        String card = id("card");
        List<EnrichedTransaction> all = IntStream.range(0, 4).mapToObj(i -> {
            EnrichedTransaction.Builder tx = transfer(card, id("account"), 19_500 * NAIRA, 40, true, Channel.CHANNEL_USSD, ago(480L * (3 - i)));
            tx.getProfileBuilder().clearUsualHours().addAllUsualHours(IntStream.range(7, 23).boxed().toList());
            return tx.build();
        }).toList();
        return new Play(Map.of(card, KNOWN), all.subList(0, 3), all.getLast());
    }

    private Play posAgent() {
        String card = id("card");
        String agent = id("agent");
        List<EnrichedTransaction> all = IntStream.range(0, 4).mapToObj(i -> {
            EnrichedTransaction.Builder tx = payment(card, 60_000 * NAIRA, "6010", ago(300L * (3 - i)));
            tx.getCoreBuilder().setChannel(Channel.CHANNEL_AGENT_POS).setEntryMode(EntryMode.ENTRY_MODE_CHIP).getAgentBuilder().setAgentId(agent);
            tx.getCoreBuilder().getMerchantBuilder().setMerchantId(agent).setTerminalId("pos-" + agent);
            tx.getTerminalBuilder().setMetersFromRegisteredPlace(2_000);
            return tx.build();
        }).toList();
        return new Play(Map.of(card, KNOWN), all.subList(0, 3), all.getLast());
    }

    /** Payments of different people. The last one is the one to decide. */
    private static Play crowd(int people, IntFunction<EnrichedTransaction.Builder> payment) {
        List<EnrichedTransaction> all = IntStream.range(0, people).mapToObj(i -> payment.apply(i).build()).toList();
        Map<String, Map<String, Object>> cards = new HashMap<>();
        all.forEach(tx -> cards.put(tx.getCore().getCardNumberHash(), KNOWN));
        return new Play(cards, all.subList(0, people - 1), all.getLast());
    }

    private Instant ago(long seconds) {
        return clock.instant().minus(Duration.ofSeconds(seconds));
    }

    private static EnrichedTransaction.Builder transfer(String card, String beneficiary, long amountMinor, int accountAgeDays, boolean isNew, Channel channel, Instant at) {
        EnrichedTransaction.Builder tx = channel == Channel.CHANNEL_USSD ? payment(card, amountMinor, "6012", at) : online(card, "device-" + card, amountMinor, "6012", at);
        tx.getCoreBuilder().setChannel(channel).clearCardBin().clearCardLast4().getTransferBuilder().setPayerAccountHash("account-" + card).setBeneficiaryAccountHash(beneficiary).setBeneficiaryBank("BANK-A");
        tx.getBeneficiaryBuilder().setIsNew(isNew).setAccountAgeDays(accountAgeDays);
        tx.getSimBuilder().setDaysSinceChange(700);
        return tx;
    }

    private static EnrichedTransaction.Builder online(String card, String device, long amountMinor, String mcc, Instant at) {
        EnrichedTransaction.Builder tx = payment(card, amountMinor, mcc, at);
        tx.getCoreBuilder().setChannel(Channel.CHANNEL_ECOMMERCE).setEntryMode(EntryMode.ENTRY_MODE_ONLINE).setDeviceFingerprintHash(device);
        tx.getDeviceBuilder().setBrowser("Chrome").setFingerprintMatchScore(0.97f);
        tx.getIpBuilder().setIpHash("ip-" + device).setCountry("NG");
        return tx;
    }

    private static EnrichedTransaction.Builder payment(String card, long amountMinor, String mcc, Instant at) {
        Timestamp time = Timestamp.newBuilder().setSeconds(at.getEpochSecond()).build();
        EnrichedTransaction.Builder tx = EnrichedTransaction.newBuilder();
        tx.getCoreBuilder().setTransactionId(UUID.randomUUID().toString()).setCardNumberHash(card).setMarket("NG").setCardBin("400000")
                .setCardLast4(String.format("%04d", ThreadLocalRandom.current().nextInt(10_000))).setTransactionTime(time).setReceivedAt(time);
        tx.getCoreBuilder().getAmountBuilder().setAmountMinor(amountMinor).setCurrency("NGN");
        tx.getCoreBuilder().getMerchantBuilder().setMerchantId("shop-" + mcc).setName(SHOPS.get(mcc)).setMcc(mcc).setCountry("NG");
        tx.getBaseAmountBuilder().setAmountMinor(amountMinor).setCurrency("NGN");
        tx.getProfileBuilder().setCustomerHash("customer-" + card).setAccountHash("account-" + card).setHomeCountry("NG").setCardAgeDays(900).setAvgAmount90DMinor(USUAL).setStddevAmount90DMinor(USUAL / 2)
                .addAllUsualHours(IntStream.range(0, 24).boxed().toList());
        tx.getCardBuilder().setIssuingCountry("NG").setProductType("CLASSIC");
        return tx;
    }

    private static String id(String kind) {
        return kind + "-" + UUID.randomUUID();
    }
}
