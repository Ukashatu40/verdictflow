package io.verdictflow.ruleengine.application;

import io.verdictflow.rules.Rule;
import io.verdictflow.rules.Truth;

/** Port for what operations want to know about evaluations. */
public interface EvaluationObserver {

    void ruleEvaluated(Rule rule, Truth result, long nanos, boolean shadow);

    void degraded();

    void shadowDropped();
}
