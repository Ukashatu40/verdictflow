# ADR-002: Twelve-service decomposition

- Status: Accepted. Revisited in the service levels with the final container diagram; since the final review a check proves that the synchronous calls have no cycle (tools/assembly/check_consistency.py)
- Date: 2026-11-29
- Source: 8-12 services, boundary choices

## Context

The requirements list eight bounded contexts but its sagas, gRPC list and DR tiers name further services (Card Management, Feature Store, Analytics, Reporting, Admin tools).

## Options considered

| Option                                       | For                                                                   | Against                                                                                |
| -------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| One service per bounded context (8)            | Simple                                                                | Hides three engines with different scaling profiles; no home for features or analytics |
| 12 services with Card Management as a module | Every service has its own data and capability; stays within the limit | At the maximum; case-management carries orchestration and card adapter                 |
| 13+ services including Card Management       | Matches the design's saga wording                                      | Exceeds the 8-12 range; Card Management has no logic or data of its own                |

## Decision

12 services as in docs/03-architecture/service-decomposition.md. Card Management is a module of case-management behind an anti-corruption layer.

## Consequences

- The 12 limit is reached; any new service requires merging one.
- Deviates from the design's saga wording; rationale is BD5.
- Trade-offs per boundary are in BD1 to BD9.

## How this will be validated

- Dependency check shows no synchronous cycle (with the final L2).
- The event design sagas run with the defined participants only.
