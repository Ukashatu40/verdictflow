# ADR-001: Implementation language and framework for core services

- Status: Accepted. Versions pinned in the rule design: Java 25, Spring Boot 4.2.1 ([pom.xml](../../platform/pom.xml))
- Date: 2026-11-28

## Context

The platform has latency-critical services (rule evaluation, risk scoring, ingestion), stream processing (Kafka Streams or ksqlDB topologies for CQRS views and real-time features), and an ML path. The design uses Resilience4j and models a bank with a Java legacy estate and 30-40 engineers, so the migration story is a Strangler Fig from Java.

## Options considered

| Option | For | Against |
|---|---|---|
| Java + Spring Boot | Kafka Streams is a JVM library, so the design's stream topologies are native; Resilience4j named in the requirements; mature gRPC, Micrometer and OpenTelemetry support; strong multithreaded CPU-bound performance for rule evaluation; fits the VerdictFlow talent pool and migration; Spring Boot 4 targets Java 25 LTS | Larger memory and slower start than Go; reaching the under-100 MB image target needs jlink or native image work; more boilerplate |
| Go | Small images, low memory, good tail latency | No Kafka Streams equivalent; second backend ecosystem for the same team; weaker fit with the design's named libraries |
| TypeScript + NestJS | Fast to build I/O-bound CRUD services | Single-threaded event loop is a weak fit for CPU-bound rule evaluation; no Kafka Streams DSL |
| Python + FastAPI | Best ML ecosystem | GIL and per-request overhead make the sub-10 ms p99 target harder; not suited to the rest |

## Decision

- Core services: Java (current LTS, Java 25 at time of writing) with Spring Boot 4.x. Spring Boot 3.5 free releases ended in June 2026, so 3.x is not chosen.
- Model training and offline feature jobs: Python (scikit-learn, LightGBM, PySpark as the requirements describes).
- Model serving path (in-process ONNX Runtime Java vs a separate Python service) trades one network hop against independent model rollout. Decided in the ML design: in process ([ADR-013](ADR-013-inference-engine.md)).
- Frontends (Case Management UI, Analytics Dashboard, Rule Console) appear in the C4 diagrams only. No UI is built unless time remains.

## Consequences

- One backend language reduces cross-service drift in contracts and tooling.
- Image size, startup time and memory: measured. All 8 images are below 100 MB compressed (78.8 to 98.3 MB) and 114 to 164 MB unpacked; ready after 5 to 20 s, 214 to 290 MiB of memory (MEASURED on a laptop, [images.md](../11-infrastructure/images.md)). It took a trimmed Java runtime and trimmed jars ([ADR-027](ADR-027-images.md)).
- SHAP-style explanations are easy in Python and harder in the JVM. Decided in the ML design: in the JVM, checked against LightGBM ([ADR-014](ADR-014-ensemble-and-explanation.md)).
- The reference implementation, if built, is small and in Java, so it takes longer to write than a TypeScript one. That cost is accepted.

## How this will be validated

- Spike in the rule design: rule evaluator throughput and p99 under JMH or a load script (MEASURED, with hardware stated).
- The delivery design: image size and startup measured and recorded (done, see Consequences).

## Sources

- Spring release announcements (Spring Boot 4.0 in November 2025; 4.1.x available by August 2026) and InfoQ coverage of Spring Boot 4 and Java 25 (September and November 2025). Re-check spring.io when pinning versions.
