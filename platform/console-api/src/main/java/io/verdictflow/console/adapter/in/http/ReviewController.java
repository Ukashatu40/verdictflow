package io.verdictflow.console.adapter.in.http;

import io.verdictflow.console.application.Metrics;
import io.verdictflow.console.application.Refused;
import io.verdictflow.console.application.Refused.Reason;
import io.verdictflow.console.application.ReviewCases;
import io.verdictflow.console.application.RuleBook;
import io.verdictflow.events.v1.CaseDisposition;
import io.verdictflow.services.v1.DashboardView;
import io.verdictflow.services.v1.DecideCaseResponse;
import io.verdictflow.services.v1.ListCasesResponse;
import io.verdictflow.services.v1.ListRulesResponse;
import java.util.Arrays;
import java.util.Map;
import java.util.function.Function;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The review queue, the rules and the dashboard. */
@RestController
public class ReviewController {

    record Assignment(String analystId, Long expectedVersion) {}

    record Verdict(String disposition, String justification, Long expectedVersion) {}

    private final ReviewCases cases;
    private final RuleBook rules;
    private final Metrics metrics;

    public ReviewController(ReviewCases cases, RuleBook rules, Metrics metrics) {
        this.cases = cases;
        this.rules = rules;
        this.metrics = metrics;
    }

    @GetMapping("/api/v1/cases")
    ResponseEntity<String> list() {
        return Json.of(ListCasesResponse.newBuilder().addAllCases(cases.list()).build());
    }

    @PostMapping("/api/v1/cases/{id}/assignment")
    ResponseEntity<String> assign(@PathVariable String id, @RequestBody Assignment a) {
        return Json.of(DecideCaseResponse.newBuilder().setCase(cases.assign(id, a.analystId == null ? "" : a.analystId, required(a.expectedVersion))).build());
    }

    @PostMapping("/api/v1/cases/{id}/decision")
    ResponseEntity<String> decide(@PathVariable String id, @RequestBody Verdict v) {
        CaseDisposition disposition = value(CaseDisposition.values(), v.disposition, CaseDisposition::name);
        return Json.of(DecideCaseResponse.newBuilder().setCase(cases.decide(id, disposition, v.justification == null ? "" : v.justification, required(v.expectedVersion))).build());
    }

    @GetMapping("/api/v1/rules")
    ResponseEntity<String> rules() {
        return Json.of(ListRulesResponse.newBuilder().addAllRules(rules.rules()).build());
    }

    @GetMapping("/api/v1/rules/{id}")
    Map<String, Object> rule(@PathVariable String id) {
        return rules.definition(id).orElseThrow(() -> new Refused(Reason.NOT_FOUND, "no such rule"));
    }

    @GetMapping("/api/v1/dashboard/metrics")
    ResponseEntity<String> metrics(@RequestParam String view) {
        return Json.of(metrics.view(value(DashboardView.values(), view, DashboardView::name)));
    }

    private static long required(Long version) {
        if (version == null) {
            throw new Refused(Reason.INVALID_ARGUMENT, "expectedVersion is required");
        }
        return version;
    }

    private static <T> T value(T[] all, String name, Function<T, String> nameOf) {
        return Arrays.stream(all).filter(v -> nameOf.apply(v).equals(name)).findFirst().orElseThrow(() -> new Refused(Reason.INVALID_ARGUMENT, "unknown value"));
    }
}
