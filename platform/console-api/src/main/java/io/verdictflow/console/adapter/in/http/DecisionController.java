package io.verdictflow.console.adapter.in.http;

import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.console.application.DecisionFeed;
import io.verdictflow.console.application.DecisionStore;
import io.verdictflow.console.application.DecisionStore.Decided;
import io.verdictflow.console.application.GraphExplorer;
import io.verdictflow.console.application.PlayScenario;
import io.verdictflow.console.application.Refused;
import io.verdictflow.console.application.Refused.Reason;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.services.v1.GetRiskScoreResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** The simulator, the live feed and one decision with its reasons. */
@RestController
public class DecisionController {

    record Summary(String id, String title, String description) {}

    /** One line of the feed. */
    record Line(String transactionId, Instant decidedAt, String amountMinor, String currency, String channel, String merchantName, String city, String action, int riskScore, List<String> reasonCodes) {

        static Line of(Decided d) {
            TransactionCore core = d.tx().getCore();
            RiskDecision r = d.decision();
            return new Line(r.getTransactionId(), Instant.ofEpochSecond(r.getDecidedAt().getSeconds(), r.getDecidedAt().getNanos()), Long.toString(core.getAmount().getAmountMinor()), core.getAmount().getCurrency(), core.getChannel().name(),
                    core.getMerchant().getName(), core.getMerchant().getCity(), r.getAction().name(), r.getRiskScore(), r.getReasonCodesList());
        }
    }

    record Lines(List<Line> decisions) {}

    record Summaries(List<Summary> scenarios) {}

    private static final int MOST_WATCHERS = 50;
    private static final Duration WATCH_FOR = Duration.ofMinutes(10); // then the browser connects again by itself

    private final PlayScenario scenarios;
    private final DecisionStore decisions;
    private final DecisionFeed feed;
    private final GraphExplorer graph;

    public DecisionController(PlayScenario scenarios, DecisionStore decisions, DecisionFeed feed, GraphExplorer graph) {
        this.scenarios = scenarios;
        this.decisions = decisions;
        this.feed = feed;
        this.graph = graph;
    }

    @GetMapping("/healthz")
    String healthy() {
        return "ok";
    }

    @GetMapping("/api/v1/scenarios")
    Summaries scenarios() {
        return new Summaries(scenarios.scenarios().stream().map(s -> new Summary(s.id(), s.title(), s.description())).toList());
    }

    @PostMapping("/api/v1/scenarios/{id}/runs")
    ResponseEntity<String> play(@PathVariable String id) {
        return Json.of(scenarios.play(id).orElseThrow(() -> new Refused(Reason.NOT_FOUND, "no such scenario")));
    }

    @GetMapping("/api/v1/decisions")
    Lines recent(@RequestParam(defaultValue = "50") int limit) {
        return new Lines(decisions.recent(Math.clamp(limit, 1, 200)).stream().map(Line::of).toList());
    }

    @GetMapping(path = "/api/v1/decisions/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    ResponseEntity<SseEmitter> watch() {
        if (feed.watching() >= MOST_WATCHERS) {
            return ResponseEntity.status(503).header("Retry-After", "60").build();
        }
        SseEmitter stream = new SseEmitter(WATCH_FOR.toMillis());
        Runnable stop = feed.watch(d -> {
            try {
                stream.send(SseEmitter.event().name("decision").id(d.decision().getTransactionId()).data(Line.of(d), MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException e) {
                stream.completeWithError(e);
            }
        });
        stream.onCompletion(stop);
        stream.onTimeout(stream::complete);
        stream.onError(e -> stop.run());
        try {
            stream.send(SseEmitter.event().comment("connected")); // sends the headers, so the browser knows at once that it is connected
        } catch (IOException e) {
            stop.run();
        }
        return ResponseEntity.ok().header("X-Accel-Buffering", "no").body(stream);
    }

    @GetMapping("/api/v1/transactions/{id}/risk-score")
    ResponseEntity<String> score(@PathVariable String id, @RequestParam(defaultValue = "false") boolean includeExplanation) {
        RiskDecision d = find(id).decision();
        GetRiskScoreResponse.Builder response = GetRiskScoreResponse.newBuilder().setTransactionId(id).setRiskScore(d.getRiskScore()).setAction(d.getAction()).setDecidedAt(d.getDecidedAt());
        return Json.of(includeExplanation ? response.setExplanation(d).build() : response.build());
    }

    @GetMapping("/api/v1/transactions/{id}/graph")
    GraphExplorer.Picture graph(@PathVariable String id) {
        return graph.around(find(id).tx());
    }

    private Decided find(String id) {
        return decisions.find(id).orElseThrow(() -> new Refused(Reason.NOT_FOUND, "no such transaction. The demo keeps one day"));
    }
}
