package io.verdictflow.riskscoring.application;

import io.verdictflow.events.v1.RiskDecision;

/** Port for what operations want to know about decisions. */
public interface DecisionObserver {

    void decided(RiskDecision decision);

    void engineError(Throwable error);
}
