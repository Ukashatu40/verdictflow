-- The demo keeps one day. The messages of the contract are stored as they are; the columns next to them are for queries.
CREATE TABLE decision (
    transaction_id text PRIMARY KEY,
    decided_at     timestamptz NOT NULL,
    transaction    bytea       NOT NULL, -- fraud.common.v1.EnrichedTransaction
    decision       bytea       NOT NULL  -- fraud.events.v1.RiskDecision
);
CREATE INDEX decision_newest ON decision (decided_at DESC);

CREATE TABLE review_case (
    case_id        text PRIMARY KEY,
    transaction_id text        NOT NULL,
    created_at     timestamptz NOT NULL,
    resolved       boolean     NOT NULL,
    priority       integer     NOT NULL,
    version        bigint      NOT NULL, -- a change must name the version it read
    content        bytea       NOT NULL  -- fraud.services.v1.Case
);
CREATE INDEX review_case_queue ON review_case (resolved, priority DESC, created_at);
