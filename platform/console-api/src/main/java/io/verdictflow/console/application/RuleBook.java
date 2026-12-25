package io.verdictflow.console.application;

import io.verdictflow.services.v1.RuleSummary;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Port to the rules as they were written. Read-only: nobody changes the rules of a public demo. */
public interface RuleBook {

    List<RuleSummary> rules();

    /** The definition with its conditions and actions, as in configs/rules/catalogue. */
    Optional<Map<String, Object>> definition(String ruleId);
}
