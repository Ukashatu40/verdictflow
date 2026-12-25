package io.verdictflow.console.adapter.out.postgres;

import com.google.protobuf.InvalidProtocolBufferException;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.console.application.DecisionStore;
import io.verdictflow.events.v1.RiskDecision;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Decisions as they were made, in the encoding of the contract. */
public final class PostgresDecisions implements DecisionStore {

    private final Database database;

    public PostgresDecisions(Database database) {
        this.database = database;
    }

    @Override
    public void save(Decided d) {
        database.change("INSERT INTO decision (transaction_id, decided_at, transaction, decision) VALUES (?, ?, ?, ?)", d.decision().getTransactionId(),
                Instant.ofEpochSecond(d.decision().getDecidedAt().getSeconds(), d.decision().getDecidedAt().getNanos()), d.tx().toByteArray(), d.decision().toByteArray());
    }

    @Override
    public Optional<Decided> find(String transactionId) {
        return database.read(PostgresDecisions::decided, "SELECT transaction, decision FROM decision WHERE transaction_id = ?", transactionId).stream().findFirst();
    }

    @Override
    public List<Decided> recent(int limit) {
        return database.read(PostgresDecisions::decided, "SELECT transaction, decision FROM decision ORDER BY decided_at DESC LIMIT ?", limit);
    }

    @Override
    public List<Decided> since(Instant since, int limit) {
        return database.read(PostgresDecisions::decided, "SELECT transaction, decision FROM decision WHERE decided_at >= ? ORDER BY decided_at DESC LIMIT ?", since, limit);
    }

    private static Decided decided(ResultSet r) throws SQLException, InvalidProtocolBufferException {
        return new Decided(EnrichedTransaction.parseFrom(r.getBytes(1)), RiskDecision.parseFrom(r.getBytes(2)));
    }
}
