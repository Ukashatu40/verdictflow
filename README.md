# VerdictFlow

Real-time payment fraud detection that explains its decisions, with Nigeria as its home market: bank transfers, USSD, POS agents and cards. Every payment goes through rules, machine learning models and a fraud graph; one service turns the three answers into a decision and says why.

**[Open the live demo](https://ukashatu40.github.io/verdictflow/)**, or start with [a payment story](https://ukashatu40.github.io/verdictflow/#/stories). After 15 minutes without a visitor the free server sleeps. It needs about a minute to wake, and the console shows recorded decisions until then.

[![The console: figures of the day, the risk of each payment as it is decided, and the share of each decision](docs/images/console-overview.png)](https://ukashatu40.github.io/verdictflow/)

The demo runs the real rules, models and decision logic in one program, with the graph in memory. The full system below has a service for each.

```mermaid
flowchart LR
  client([Payment channel]) --> gw["Gateway<br/>Envoy + guard"]
  gw --> ing[transaction-ingestion]
  ing --> risk[risk-scoring]
  risk --> rules[rule-engine]
  risk --> ml[anomaly-detection]
  risk --> links[graph-analysis]
  rules --> fs[feature-store]
  ml --> fs
  fs --> redis[(Redis)]
  ing --> pg[(PostgreSQL)]
  ing -- outbox --> kafka[[Kafka]]
  kafka --> links
  links --> neo[(Neo4j)]
```

## What runs

| Part | What it does |
|---|---|
| Rules | 29 rules in YAML, nine of them for transfers and agents in Nigeria, with versions, shadow mode and a backtest that uses the production evaluator |
| Models | Gradient boosting and an isolation forest in ONNX Runtime, with SHAP reasons, drift checks and challengers in shadow |
| Graph | Cards, bank accounts, devices, addresses and merchants in Neo4j; distance to known fraud, rings, templates |
| Decision | Approve, ask for a second factor, review or decline, with the reasons; a stated fallback for every engine that fails |
| Platform | gRPC with deadlines and circuit breakers, Kafka through an outbox, hashed card numbers, one trace from the gateway to Kafka |

Java 25, Spring Boot, gRPC, Kafka, PostgreSQL, Redis, Neo4j, ONNX Runtime, Envoy, Prometheus, OpenTelemetry.

## Try it

Needs Java 25, Maven, Docker and Python 3.13 or newer.

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt
cd platform
mvn install      # builds and runs all tests
./smoke.sh       # starts everything, sends payments, then breaks one service after the other
```

`bash tools/event-contracts/run_checks.sh` checks contracts, rules, policies, alerts and generated files against each other.

## Find your way

| Folder | Content |
|---|---|
| [platform](platform/README.md) | the services and their shared modules |
| [api-specs](api-specs) | gRPC contracts and the OpenAPI document |
| [configs](configs) | rules, features, models, gateway, mesh, alerts: the sources that code and documents are generated from |
| [console](console/README.md) | the web page: live payments, investigation, review queue, rules, analytics, payment stories |
| [deploy](deploy) | Kubernetes files and a Helm chart |
| [docs](docs/README.md) | design, decisions and measurements |
| [diagrams](diagrams) | C4, sequence, deployment and state diagrams |
| [tools](tools) | generators, checkers and tests of the whole system |

## How to read the numbers

| Label | Meaning |
|---|---|
| MEASURED | measured, with the machine named next to it |
| SIMULATED | from invented data. It shows that the code works, not how much real fraud it would find |
| TARGET, DESIGN | what the design has to reach |
| ESTIMATE, ASSUMED | calculated, or a starting value without proof |

## Not built

customer-profile, reference-data, case-management, notification, analytics and audit-compliance are specified, not written. The platform has run on a laptop and in a local Kubernetes cluster, never with real payments. The full list is in the [platform README](platform/README.md#not-built).

All cards, accounts, banks, people and merchants are invented. The project has no link with the Central Bank of Nigeria, NIBSS or any bank and does not claim to be compliant: [which Nigerian rules it uses](docs/06-compliance/nigeria.md). Licence: [MIT](LICENSE).
