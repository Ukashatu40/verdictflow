# Documentation

Start with the first three. The rest is reference.

| Question | Document |
|---|---|
| What are the services and why these? | [Service decomposition](03-architecture/service-decomposition.md) |
| How is a decision made? | [Risk scoring](09-risk-scoring/risk-scoring-design.md) |
| How does it stay fast? | [Latency budget](03-architecture/latency-budget.md) |
| Which Nigerian rules does it use? | [Nigeria](06-compliance/nigeria.md) |

| Area | Design | Results |
|---|---|---|
| Rules | [engine](06-rules/rule-engine-design.md), [catalogue](06-rules/rule-catalogue.md), [life of a rule](06-rules/lifecycle-and-versions.md) | [backtest](06-rules/backtest-report.md) |
| Models | [serving](07-ml/serving.md), [features](07-ml/feature-list.md), [challengers](07-ml/champion-challenger.md) | [model report](07-ml/model-report.md) |
| Graph | [design](08-graph/graph-design.md), [updates](08-graph/sync.md), [queries](08-graph/queries.md) | [study](08-graph/graph-study.md), [latency](08-graph/graph-latency.md) |
| Decision | [failures and fallbacks](09-risk-scoring/fallbacks.md) | [decision study](09-risk-scoring/decision-study.md) |
| Events | [Kafka](04-events/kafka-topology.md), [schemas](04-events/event-schemas.md), [sagas](04-events/sagas.md) | |
| API and gateway | [gateway](05-apis/gateway-design.md), [limits](05-apis/rate-limiting.md), [sign-in](05-apis/auth.md) | [gateway test](05-apis/gateway-test-report.md) |
| Security | [mesh](10-security/service-mesh.md), [encryption](10-security/encryption.md), [data rules](10-security/compliance.md) | [mesh test](10-security/mesh-test-report.md) |
| Demo and console | [put it online](11-infrastructure/deploy-demo.md), [console](adr/ADR-032-console.md) | [fits a free server](11-infrastructure/demo.md) |
| Delivery | [deployment](11-infrastructure/deployment.md), [pipeline](11-infrastructure/cicd.md), [disaster recovery](13-dr/dr-plan.md) | [images](11-infrastructure/images.md) |
| Operations | [monitoring](12-observability/monitoring-design.md), [alerts](12-observability/alerts.md), [runbooks](12-observability/runbooks/README.md), [service levels](12-observability/sla.md) | [alert test](12-observability/alerting-test-report.md) |

Decisions with their alternatives: [adr](adr).
