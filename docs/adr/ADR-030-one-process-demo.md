# ADR-030: The public demo runs the use cases of the services in one process

Status: Accepted
Related: ADR-004, ADR-012, ADR-027. Code: [console-api](../../platform/console-api). Measurements: [demo.md](../11-infrastructure/demo.md)

## Context

The platform needs Kafka, Neo4j, Redis, PostgreSQL and seven services. A free server has 512 MB of memory and a tenth of a processor. A demo that shows invented answers would prove nothing, so the real rules, model, graph score and decision must run there.

## Decision

1. **One more service, console-api, is the API of the analyst console.** In demo mode it calls the use cases of rule-engine, anomaly-detection, graph-analysis and risk-scoring directly. Each of them offers its `application` package as a small jar without gRPC. This works because a use case knows no technology (ADR-012).
2. **Only the outermost ring is replaced:** windows, batch features and the graph are kept in memory, decisions and cases in PostgreSQL. The mapping of a result to the contract sits next to the use case, so both ways give the same message.
3. **Anybody can use it, so it accepts nothing personal.** Payments come from stories with invented cards. There is no field for a card number and no free text: analysts and reasons come from lists. Limits per address and for everybody together. Data is kept for 24 hours.
4. **Payments for the live feed are decided only while somebody watches,** so the free database can sleep.

## Alternatives considered

- **All services on one free server.** Seven Java processes do not fit into 512 MB.
- **Recorded answers in the browser.** Fits anywhere, but nothing is decided. The console uses it only while the server wakes up, and says so.
- **Moving the use cases into the core modules.** Changes seven packages for one consumer.
- **A second, simpler implementation.** Would drift away from the platform.

## Consequences

- The in-memory graph knows two patterns, the money mule (GT-03) and the device farm (GT-04), and no communities. The other two patterns need Neo4j.
- No shadow rules or challenger models are kept, no drift and no metrics endpoint.
- Windows and graph are lost when the server restarts or sleeps. Decisions and cases stay.
- The rule engine's compute budget of 5 ms is 2 s here: with a tenth of a processor the process is paused for up to 90 ms at a time, and every decision would be reported as degraded.
- The mode that calls the real services over gRPC is not built yet.
