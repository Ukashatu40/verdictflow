package io.verdictflow.console.application;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.DecisionAction;
import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.console.application.Deadlines.Start;
import io.verdictflow.console.application.DecisionStore.Decided;
import io.verdictflow.console.application.Refused.Reason;
import io.verdictflow.events.v1.CaseDisposition;
import io.verdictflow.events.v1.CasePriority;
import io.verdictflow.services.v1.Case;
import io.verdictflow.services.v1.CaseStatus;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The review queue: a payment that needs a person becomes a case, somebody takes it, and decides. Everybody on the internet
 * can write here, so there is no free text: analysts and reasons come from lists.
 */
public final class ReviewCases {

    private static final String DENIED = "CUSTOMER_DENIED_PAYMENT";
    public static final Set<String> REASONS = Set.of("CUSTOMER_CONFIRMED_PAYMENT", DENIED, "KNOWN_FRAUD_PATTERN", "USUAL_BEHAVIOUR", "NEEDS_SPECIALIST");
    public static final List<String> ANALYSTS = List.of("analyst-1", "analyst-2", "analyst-3");
    private static final int LISTED = 100;

    private final CaseStore cases;
    private final DecisionStore decisions;
    private final History history;
    private final Deadlines deadlines;
    private final Clock clock;

    public ReviewCases(CaseStore cases, DecisionStore decisions, History history, Deadlines deadlines, Clock clock) {
        this.cases = cases;
        this.decisions = decisions;
        this.history = history;
        this.deadlines = deadlines;
        this.clock = clock;
    }

    void openFor(Decided d) {
        if (d.decision().getAction() != DecisionAction.DECISION_ACTION_MANUAL_REVIEW) {
            return;
        }
        TransactionCore core = d.tx().getCore();
        CasePriority priority = d.decision().getRiskScore() >= 700 ? CasePriority.CASE_PRIORITY_HIGH : CasePriority.CASE_PRIORITY_MEDIUM;
        Instant now = clock.instant();
        cases.open(Case.newBuilder().setCaseId(UUID.randomUUID().toString()).setStatus(CaseStatus.CASE_STATUS_OPEN).setPriority(priority).setTransactionId(core.getTransactionId())
                .setCardMasked(core.getCardBin().isEmpty() ? "" : core.getCardBin() + "******" + core.getCardLast4()).setAmount(core.getAmount()).setMerchantName(core.getMerchant().getName())
                .setRiskScore(d.decision().getRiskScore()).setAction(d.decision().getAction()).setCreatedAt(timestamp(now))
                .setSlaDueAt(timestamp(now.plus(priority == CasePriority.CASE_PRIORITY_HIGH ? Duration.ofMinutes(30) : Duration.ofHours(4)))).setVersion(1)
                .addAllDeadlines(deadlines.after(Start.PAYMENT, Instant.ofEpochSecond(core.getReceivedAt().getSeconds()), core.getChannel())).build());
    }

    public List<Case> list() {
        return cases.list(LISTED);
    }

    public Case assign(String caseId, String analyst, long expectedVersion) {
        if (!ANALYSTS.contains(analyst)) {
            throw new Refused(Reason.INVALID_ARGUMENT, "analystId must be one of " + ANALYSTS);
        }
        return change(undecided(caseId).toBuilder().setStatus(CaseStatus.CASE_STATUS_ASSIGNED).setAssigneeId(analyst), expectedVersion);
    }

    public Case decide(String caseId, CaseDisposition disposition, String reason, long expectedVersion) {
        if (disposition != CaseDisposition.CASE_DISPOSITION_CONFIRMED_FRAUD && disposition != CaseDisposition.CASE_DISPOSITION_FALSE_POSITIVE && disposition != CaseDisposition.CASE_DISPOSITION_ESCALATED) {
            throw new Refused(Reason.INVALID_ARGUMENT, "disposition must be CONFIRMED_FRAUD, FALSE_POSITIVE or ESCALATED");
        }
        if (!REASONS.contains(reason)) {
            throw new Refused(Reason.INVALID_ARGUMENT, "justification must be one of " + REASONS.stream().sorted().toList());
        }
        Case current = undecided(caseId);
        if (current.getAssigneeId().isEmpty()) {
            throw new Refused(Reason.FAILED_PRECONDITION, "the case must be assigned before it is decided");
        }
        boolean escalated = disposition == CaseDisposition.CASE_DISPOSITION_ESCALATED;
        Case.Builder next = current.toBuilder().setStatus(escalated ? CaseStatus.CASE_STATUS_ESCALATED : CaseStatus.CASE_STATUS_RESOLVED).setDisposition(disposition);
        Optional<Decided> payment = disposition == CaseDisposition.CASE_DISPOSITION_CONFIRMED_FRAUD ? decisions.find(current.getTransactionId()) : Optional.empty();
        if (reason.equals(DENIED)) { // the customer has complained, so the clock of the bank starts
            payment.ifPresent(d -> next.addAllDeadlines(deadlines.after(Start.COMPLAINT, clock.instant(), d.tx().getCore().getChannel())));
        }
        Case decided = change(next, expectedVersion);
        payment.ifPresent(d -> history.confirmFraud(d.tx()));
        return decided;
    }

    private Case undecided(String caseId) {
        Case c = cases.find(caseId).orElseThrow(() -> new Refused(Reason.NOT_FOUND, "no such case"));
        if (c.getStatus() == CaseStatus.CASE_STATUS_RESOLVED) {
            throw new Refused(Reason.FAILED_PRECONDITION, "the case is already decided");
        }
        return c;
    }

    private Case change(Case.Builder next, long expectedVersion) {
        Case c = next.setVersion(expectedVersion + 1).build();
        if (!cases.replace(c)) {
            throw new Refused(Reason.ABORTED, "the case was changed by somebody else, read it again");
        }
        return c;
    }

    private static Timestamp timestamp(Instant t) {
        return Timestamp.newBuilder().setSeconds(t.getEpochSecond()).build();
    }
}
