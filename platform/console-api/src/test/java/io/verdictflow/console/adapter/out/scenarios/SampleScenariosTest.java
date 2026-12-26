package io.verdictflow.console.adapter.out.scenarios;

import static org.assertj.core.api.Assertions.assertThat;

import io.verdictflow.console.application.Scenario;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SampleScenariosTest {

    private static final List<String> IDS = List.of("ordinary", "savings-group", "new-phone", "sim-swap", "transfer-scam", "mule-account", "ussd-night", "pos-agent", "account-takeover", "card-testing");

    /** The models know the hour. Without this a visitor in the evening saw other decisions than one at noon. */
    @ParameterizedTest
    @ValueSource(ints = {0, 1, 2, 3, 5, 7, 9, 12, 15, 18, 19, 20, 21, 22, 23})
    void aStoryHappensAtItsOwnHourWheneverItIsPlayed(int hour) {
        Instant now = Instant.parse("2026-12-26T00:30:00Z").plus(Duration.ofHours(hour));
        Map<String, Map<String, Scenario.Words>> texts = new HashMap<>();
        IDS.forEach(id -> texts.put(id, Map.of()));
        for (Scenario s : new SampleScenarios(Clock.fixed(now, ZoneOffset.UTC)).all(texts)) {
            var payment = s.play().get().payment().getCore();
            assertThat(Instant.ofEpochSecond(payment.getTransactionTime().getSeconds()).atZone(ZoneId.of("Africa/Lagos")).getHour()).as(s.id()).isEqualTo(s.id().equals("ussd-night") ? 2 : 13);
            assertThat(Towns.names()).contains(payment.getMerchant().getCity());
            assertThat(payment.getReceivedAt().getSeconds()).as("the platform's own clock").isEqualTo(now.getEpochSecond());
        }
    }

    @Test
    void everydayPaymentsDifferAndAreComplete() {
        SampleScenarios samples = new SampleScenarios(Clock.systemUTC());
        Random random = new Random(7);
        var payments = IntStream.range(0, 400).mapToObj(i -> samples.everyday(random).payment().getCore()).toList();
        assertThat(payments).allSatisfy(p -> {
            assertThat(p.getMerchant().getName()).startsWith("Example ");
            assertThat(p.getAmount().getAmountMinor()).isBetween(50_000L, 3_800_000L);
        });
        assertThat(payments.stream().map(p -> p.getMerchant().getCity()).distinct()).hasSizeGreaterThan(10);
        assertThat(payments.stream().map(p -> p.getChannel()).distinct()).hasSize(4);
    }
}
