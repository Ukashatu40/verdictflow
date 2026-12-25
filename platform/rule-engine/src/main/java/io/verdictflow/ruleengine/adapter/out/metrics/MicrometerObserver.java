package io.verdictflow.ruleengine.adapter.out.metrics;

import io.verdictflow.ruleengine.application.EvaluationObserver;
import io.verdictflow.rules.Rule;
import io.verdictflow.rules.Truth;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;

/** Trigger rate and cost of every rule, as Prometheus metrics. */
public final class MicrometerObserver implements EvaluationObserver {

    private final MeterRegistry metrics;

    public MicrometerObserver(MeterRegistry metrics) {
        this.metrics = metrics;
    }

    @Override
    public void ruleEvaluated(Rule rule, Truth result, long nanos, boolean shadow) {
        metrics.timer("rule_evaluation", "rule", rule.id(), "version", Integer.toString(rule.version()), "mode", shadow ? "shadow" : "active", "result", result.name())
                .record(Duration.ofNanos(nanos));
        if (nanos > rule.maxNanos()) {
            metrics.counter("rule_over_budget_total", "rule", rule.id()).increment();
        }
    }

    @Override
    public void degraded() {
        metrics.counter("rule_engine_degraded_total").increment();
    }

    @Override
    public void shadowDropped() {
        metrics.counter("rule_shadow_dropped_total").increment();
    }
}
