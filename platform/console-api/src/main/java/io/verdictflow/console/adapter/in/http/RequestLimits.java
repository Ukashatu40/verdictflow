package io.verdictflow.console.adapter.in.http;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.util.HashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Limits per address and for everybody together, counted per minute. The demo has a tenth of a processor, so the limit for
 * everybody protects it even when the addresses are false. Addresses stay in memory for a minute and are never logged.
 */
public final class RequestLimits extends OncePerRequestFilter {

    /** Requests per minute. {@code addressHeader}: where the proxy in front writes the address; empty without a proxy. */
    public record Limits(int reads, int changes, int changesOfAll, int largestBody, String addressHeader) {}

    private static final Logger LOG = LoggerFactory.getLogger(RequestLimits.class);
    private static final int MOST_ADDRESSES = 10_000;

    private final Limits limits;
    private final Clock clock;
    private final Map<String, Integer> counts = new HashMap<>();
    private long minute;
    private boolean warned;

    public RequestLimits(Limits limits, Clock clock) {
        this.limits = limits;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain next) throws ServletException, IOException {
        boolean change = !request.getMethod().equals("GET") && !request.getMethod().equals("HEAD") && !request.getMethod().equals("OPTIONS");
        if (request.getRequestURI().equals("/healthz")) {
            next.doFilter(request, response);
        } else if (request.getContentLengthLong() > limits.largestBody || change && request.getContentLengthLong() < 0 && request.getHeader("Transfer-Encoding") != null) {
            refuse(response, 413, 3, "the request is too large");
        } else if (!allowed(address(request), change)) {
            response.setHeader("Retry-After", Long.toString(60 - clock.millis() / 1000 % 60));
            refuse(response, 429, 8, "too many requests, try again in a minute");
        } else {
            next.doFilter(request, response);
        }
    }

    private synchronized boolean allowed(String address, boolean change) {
        long now = clock.millis() / 60_000;
        if (now != minute || counts.size() > MOST_ADDRESSES) {
            minute = now;
            counts.clear();
        }
        int mine = counts.merge((change ? "w " : "r ") + address, 1, Integer::sum);
        if (mine > (change ? limits.changes : limits.reads)) {
            return false;
        }
        return !change || counts.merge("all", 1, Integer::sum) <= limits.changesOfAll;
    }

    private String address(HttpServletRequest request) {
        if (limits.addressHeader.isEmpty()) {
            return request.getRemoteAddr();
        }
        String header = request.getHeader(limits.addressHeader);
        if (header == null) {
            warnOnce();
            return request.getRemoteAddr();
        }
        return header;
    }

    private synchronized void warnOnce() {
        if (!warned) {
            warned = true;
            LOG.warn("a request came without the header {}: visitors behind the same proxy share one limit", limits.addressHeader);
        }
    }

    private static void refuse(HttpServletResponse response, int status, int code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"code\":" + code + ",\"message\":\"" + message + "\"}");
    }
}
