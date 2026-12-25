package io.verdictflow.console.application;

import io.verdictflow.common.v1.DecisionAction;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.events.v1.RuleResult;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/** What the customer is told about a payment that is not simply approved, in every language of the market. */
public record CustomerWarnings(List<Warning> warnings) {

    public record Text(String title, String text) {}

    /** {@code rules}: the warning fits when one of them was triggered. Without rules it fits always. {@code to}: who may see it. */
    public record Warning(String id, Set<String> rules, String to, Map<String, Text> texts) {}

    public CustomerWarnings {
        warnings = List.copyOf(warnings);
        if (warnings.isEmpty() || !warnings.getLast().rules().isEmpty()) {
            throw new IllegalArgumentException("the last warning must fit every payment");
        }
    }

    public Optional<Warning> about(RiskDecision decision) {
        if (decision.getAction() == DecisionAction.DECISION_ACTION_AUTO_APPROVE) {
            return Optional.empty();
        }
        Set<String> triggered = decision.getTriggeredRulesList().stream().map(RuleResult::getRuleId).collect(Collectors.toSet());
        return warnings.stream().filter(w -> w.rules().isEmpty() || w.rules().stream().anyMatch(triggered::contains)).findFirst();
    }
}
