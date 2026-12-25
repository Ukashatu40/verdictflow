# ADR-019: One cell per jurisdiction

Status: Accepted. The second sites and the failover are in [ADR-029](ADR-029-failover-and-error-budget.md)
Related: ADR-009, ADR-018. Rules: [compliance.md](../10-security/compliance.md)

## Context

One architecture has to satisfy PCI DSS and the data rules of every market, with the differences as configuration.

The home market is Nigeria. A circular of the Central Bank of 15 June 2026 requires that data of payment transactions made in Nigeria is stored and managed in Nigeria from 1 January 2027 ([CBN, PSS/DIR/PUB/CIR/001/004](../06-compliance/nigeria.md), read 2026-12-24). A standby database in another country is storage. The European Union has its own rules, and a payment there must be erasable when no law of the Union needs it.

## Decision

1. **A cell is a complete installation** with its own cluster, databases, Kafka, keys and trust domain. There is one for Nigeria, one for the European Union and one for Singapore with Southeast Asia.
2. **A payment belongs to the cell of its market.** transaction-ingestion refuses payments of other cells. The list of markets and the legal rules of each cell are configuration, the code is the same.
3. **The second site is in the same jurisdiction.** The Nigerian cell has two data centres in the country, Lagos and Abuja, and we run Kubernetes and the databases there ourselves.
4. **Only data without persons crosses a border:** rules, models, code, sums.
5. **The public demo is not a cell.** It runs on servers abroad and holds only invented data. It must never receive a real payment.

## Alternatives considered

- **One installation with a column for the jurisdiction.** Cheapest. Every query, backup, log and replica would have to respect the column for ever. One mistake is a violation, and a European erasure would run next to Nigerian records that must stay.
- **The Nigerian cell in a cloud region abroad, with encrypted data and the key in Nigeria.** Encrypted data is still stored data, and we read no exception for it in the circular. Without the key the site could not take over either.
- **One site in Nigeria and the second in a cloud region.** The second site is only useful when it holds the data.

## Consequences

- Three cells cost more than one. Cells can have different sizes. Running the databases ourselves in Nigeria costs people, which a managed service would save.
- A ring that works in Nigeria and Germany is seen as two. A shared list of confirmed devices would need a legal basis; it is not part of this design.
- A model that is trained in one cell may be used in another only if it contains no personal data. The gradient boosting models here store thresholds of features, not cards. Counsel has to confirm this.
- Whether the Nigerian rule covers a bank of another country that uses the platform was not checked.
- Not built: cells, replication and routing. Built: the check in ingestion and its configuration.
