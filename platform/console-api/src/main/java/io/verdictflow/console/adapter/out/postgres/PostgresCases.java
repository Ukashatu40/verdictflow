package io.verdictflow.console.adapter.out.postgres;

import io.verdictflow.console.application.CaseStore;
import io.verdictflow.services.v1.Case;
import io.verdictflow.services.v1.CaseStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Cases in the encoding of the contract, with the columns that queries need next to it. */
public final class PostgresCases implements CaseStore {

    private final Database database;

    public PostgresCases(Database database) {
        this.database = database;
    }

    @Override
    public void open(Case c) {
        database.change("INSERT INTO review_case (case_id, transaction_id, created_at, resolved, priority, version, content) VALUES (?, ?, ?, ?, ?, ?, ?)", c.getCaseId(), c.getTransactionId(),
                Instant.ofEpochSecond(c.getCreatedAt().getSeconds()), resolved(c), c.getPriorityValue(), c.getVersion(), c.toByteArray());
    }

    @Override
    public Optional<Case> find(String caseId) {
        return database.read(r -> Case.parseFrom(r.getBytes(1)), "SELECT content FROM review_case WHERE case_id = ?", caseId).stream().findFirst();
    }

    @Override
    public List<Case> list(int limit) {
        return database.read(r -> Case.parseFrom(r.getBytes(1)), "SELECT content FROM review_case ORDER BY resolved, priority DESC, created_at LIMIT ?", limit);
    }

    @Override
    public boolean replace(Case c) {
        return database.change("UPDATE review_case SET content = ?, resolved = ?, version = ? WHERE case_id = ? AND version = ?", c.toByteArray(), resolved(c), c.getVersion(), c.getCaseId(), c.getVersion() - 1) == 1;
    }

    private static boolean resolved(Case c) {
        return c.getStatus() == CaseStatus.CASE_STATUS_RESOLVED;
    }
}
