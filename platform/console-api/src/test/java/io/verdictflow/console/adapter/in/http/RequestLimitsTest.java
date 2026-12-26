package io.verdictflow.console.adapter.in.http;

import static org.assertj.core.api.Assertions.assertThat;

import io.verdictflow.console.adapter.in.http.RequestLimits.Limits;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestLimitsTest {

    private Instant now = Instant.parse("2026-12-25T10:00:15Z");
    private final Clock clock = new Clock() {
        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    };

    private int send(RequestLimits limits, String method, String address, String forwarded) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, "/api/v1/rules");
        request.setRemoteAddr(address);
        if (forwarded != null) {
            request.addHeader("X-Client", forwarded);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        limits.doFilter(request, response, new MockFilterChain());
        if (response.getStatus() == 429) {
            assertThat(response.getHeader("Retry-After")).isEqualTo("45");
        }
        return response.getStatus();
    }

    @Test
    void eachAddressHasItsOwnLimitUntilTheNextMinute() throws Exception {
        RequestLimits limits = new RequestLimits(new Limits(2, 1, 100, 1000, ""), clock);
        assertThat(send(limits, "GET", "a", null)).isEqualTo(200);
        assertThat(send(limits, "GET", "a", null)).isEqualTo(200);
        assertThat(send(limits, "GET", "a", null)).isEqualTo(429);
        assertThat(send(limits, "POST", "a", null)).isEqualTo(200);
        assertThat(send(limits, "GET", "b", null)).isEqualTo(200);
        now = now.plusSeconds(60);
        assertThat(send(limits, "GET", "a", null)).isEqualTo(200);
    }

    @Test
    void manyAddressesTogetherCannotUseUpTheProcessor() throws Exception {
        RequestLimits limits = new RequestLimits(new Limits(100, 100, 3, 1000, ""), clock);
        for (int i = 0; i < 3; i++) {
            assertThat(send(limits, "POST", "address-" + i, null)).isEqualTo(200);
        }
        assertThat(send(limits, "POST", "address-4", null)).isEqualTo(429);
        assertThat(send(limits, "GET", "address-4", null)).isEqualTo(200);
    }

    @Test
    void aForwardedAddressIsBelievedOnlyWhenAProxyWritesIt() throws Exception {
        RequestLimits without = new RequestLimits(new Limits(1, 1, 100, 1000, ""), clock);
        send(without, "GET", "a", "x");
        assertThat(send(without, "GET", "a", "y")).isEqualTo(429);
        RequestLimits behind = new RequestLimits(new Limits(1, 1, 100, 1000, "X-Client"), clock);
        send(behind, "GET", "proxy", "x");
        assertThat(send(behind, "GET", "proxy", "y")).isEqualTo(200);
        assertThat(send(behind, "GET", "proxy", null)).as("without the header the address of the proxy counts").isEqualTo(200);
        assertThat(send(behind, "GET", "proxy", null)).isEqualTo(429);
    }
}
