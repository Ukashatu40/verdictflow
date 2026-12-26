package io.verdictflow.console.application;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.console.application.DecisionStore.Decided;
import io.verdictflow.console.application.Refused.Reason;
import io.verdictflow.events.v1.CaseDisposition;
import io.verdictflow.events.v1.CasePriority;
import io.verdictflow.events.v1.RuleResult;
import io.verdictflow.services.v1.BacklogRow;
import io.verdictflow.services.v1.Case;
import io.verdictflow.services.v1.CaseBacklog;
import io.verdictflow.services.v1.CaseStatus;
import io.verdictflow.services.v1.DashboardView;
import io.verdictflow.services.v1.FraudStatistics;
import io.verdictflow.services.v1.GetDashboardMetricsResponse;
import io.verdictflow.services.v1.ModelPerformance;
import io.verdictflow.services.v1.ModelStat;
import io.verdictflow.services.v1.RuleEffectiveness;
import io.verdictflow.services.v1.RuleStat;
import io.verdictflow.services.v1.StatsBucket;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/** The dashboard of the last 24 hours, counted when it is asked for. The demo keeps one day, so there is little to count. */
public final class Metrics {

    private static final int COUNTED = 5_000;

    private record Slot(long hour, Channel channel) {}

    private final DecisionStore decisions;
    private final CaseStore cases;
    private final ModelStat model;
    private final Clock clock;

    public Metrics(DecisionStore decisions, CaseStore cases, ModelStat model, Clock clock) {
        this.decisions = decisions;
        this.cases = cases;
        this.model = model;
        this.clock = clock;
    }

    public GetDashboardMetricsResponse view(DashboardView view) {
        Instant now = clock.instant();
        GetDashboardMetricsResponse.Builder r = GetDashboardMetricsResponse.newBuilder().setView(view).setAsOf(Timestamp.newBuilder().setSeconds(now.getEpochSecond()));
        return switch (view) {
            case DASHBOARD_VIEW_FRAUD_STATISTICS -> r.setFraudStatistics(statistics(day(now))).build();
            case DASHBOARD_VIEW_RULE_EFFECTIVENESS -> r.setRuleEffectiveness(rules(day(now))).build();
            case DASHBOARD_VIEW_MODEL_PERFORMANCE -> r.setModelPerformance(ModelPerformance.newBuilder().addModels(model)).build();
            case DASHBOARD_VIEW_CASE_BACKLOG -> r.setCaseBacklog(backlog()).build();
            default -> throw new Refused(Reason.INVALID_ARGUMENT, "this view is not part of the demo");
        };
    }

    private List<Decided> day(Instant now) {
        return decisions.since(now.minus(Duration.ofHours(24)), COUNTED);
    }

    private static FraudStatistics statistics(List<Decided> day) {
        Map<Slot, StatsBucket.Builder> buckets = new HashMap<>();
        for (Decided d : day) {
            Slot slot = new Slot(d.decision().getDecidedAt().getSeconds() / 3600, d.tx().getCore().getChannel());
            StatsBucket.Builder b = buckets.computeIfAbsent(slot, s -> StatsBucket.newBuilder().setBucketStart(Timestamp.newBuilder().setSeconds(s.hour * 3600)).setChannel(s.channel).setMarket(d.tx().getCore().getMarket()));
            long amount = d.tx().getCore().getAmount().getAmountMinor();
            b.setProcessed(b.getProcessed() + 1).setProcessedAmountMinor(b.getProcessedAmountMinor() + amount);
            switch (d.decision().getAction()) {
                case DECISION_ACTION_AUTO_APPROVE -> b.setApproved(b.getApproved() + 1);
                case DECISION_ACTION_STEP_UP_AUTH -> b.setStepUp(b.getStepUp() + 1);
                case DECISION_ACTION_MANUAL_REVIEW -> b.setManualReview(b.getManualReview() + 1);
                case DECISION_ACTION_AUTO_DECLINE -> b.setDeclined(b.getDeclined() + 1).setDeclinedAmountMinor(b.getDeclinedAmountMinor() + amount);
                default -> { }
            }
        }
        return FraudStatistics.newBuilder().addAllBuckets(buckets.values().stream().map(StatsBucket.Builder::build).sorted((a, b) -> Long.compare(a.getBucketStart().getSeconds(), b.getBucketStart().getSeconds())).toList()).build();
    }

    /** Right or wrong is only known for the payments that an analyst has decided. */
    private RuleEffectiveness rules(List<Decided> day) {
        Map<String, CaseDisposition> known = cases.list(COUNTED).stream().collect(Collectors.toMap(Case::getTransactionId, Case::getDisposition, (a, b) -> a));
        Map<String, RuleStat.Builder> stats = new TreeMap<>();
        for (Decided d : day) {
            for (RuleResult rule : d.decision().getTriggeredRulesList()) {
                RuleStat.Builder s = stats.computeIfAbsent(rule.getRuleId(), id -> RuleStat.newBuilder().setRuleId(id));
                s.setTriggerCount(s.getTriggerCount() + 1);
                switch (known.getOrDefault(d.decision().getTransactionId(), CaseDisposition.CASE_DISPOSITION_UNSPECIFIED)) {
                    case CASE_DISPOSITION_CONFIRMED_FRAUD -> s.setTruePositives(s.getTruePositives() + 1);
                    case CASE_DISPOSITION_FALSE_POSITIVE -> s.setFalsePositives(s.getFalsePositives() + 1);
                    default -> { }
                }
            }
        }
        return RuleEffectiveness.newBuilder().addAllRules(stats.values().stream().map(RuleStat.Builder::build).toList()).build();
    }

    private CaseBacklog backlog() {
        Map<CasePriority, Long> open = cases.list(COUNTED).stream().filter(c -> c.getStatus() != CaseStatus.CASE_STATUS_RESOLVED).collect(Collectors.groupingBy(Case::getPriority, TreeMap::new, Collectors.counting()));
        return CaseBacklog.newBuilder().addAllRows(open.entrySet().stream().map(e -> BacklogRow.newBuilder().setPriority(e.getKey()).setOpenCases(e.getValue()).build()).toList()).build();
    }
}
