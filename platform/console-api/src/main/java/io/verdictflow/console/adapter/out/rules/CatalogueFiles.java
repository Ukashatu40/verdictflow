package io.verdictflow.console.adapter.out.rules;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Severity;
import io.verdictflow.console.application.RuleBook;
import io.verdictflow.services.v1.RuleStatus;
import io.verdictflow.services.v1.RuleSummary;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Stream;
import tools.jackson.databind.JsonNode;
import tools.jackson.dataformat.yaml.YAMLMapper;

/** The active rules of configs/rules/rule-set.yaml. */
public final class CatalogueFiles implements RuleBook {

    private final Map<String, JsonNode> active = new TreeMap<>();
    private final YAMLMapper yaml = new YAMLMapper();

    public CatalogueFiles(Path rulesDirectory) {
        try (Stream<Path> files = Files.list(rulesDirectory.resolve("catalogue"))) {
            List<String> refs = yaml.readTree(Files.readString(rulesDirectory.resolve("rule-set.yaml"))).get("active").valueStream().map(JsonNode::asString).toList();
            for (Path file : files.filter(f -> f.toString().endsWith(".yaml")).toList()) {
                for (JsonNode rule : yaml.readTree(Files.readString(file)).get("rules")) {
                    if (refs.contains(rule.get("rule_id").asString() + "@" + rule.get("version").asInt())) {
                        active.put(rule.get("rule_id").asString(), rule);
                    }
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public List<RuleSummary> rules() {
        return active.values().stream().map(r -> RuleSummary.newBuilder().setRuleId(r.get("rule_id").asString()).setVersion(r.get("version").asInt()).setName(r.get("name").asString())
                .setCategory(r.get("category").asString()).setSeverity(Severity.valueOf("SEVERITY_" + r.get("severity").asString().toUpperCase())).setStatus(RuleStatus.RULE_STATUS_ACTIVE).setAuthor(r.get("author").asString())
                .setEffectiveDate(Timestamp.newBuilder().setSeconds(LocalDate.parse(r.get("effective_date").asString()).atStartOfDay(ZoneOffset.UTC).toEpochSecond())).build()).toList();
    }

    @Override
    @SuppressWarnings("unchecked")
    public Optional<Map<String, Object>> definition(String ruleId) {
        return Optional.ofNullable(active.get(ruleId)).map(r -> (Map<String, Object>) yaml.convertValue(r, Map.class));
    }
}
