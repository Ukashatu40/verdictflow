# Demo on a free server

console-api in demo mode ([ADR-030](../adr/ADR-030-one-process-demo.md)). API: [console-api.v1.yaml](../../api-specs/openapi/console-api.v1.yaml).

## Does it fit?

MEASURED on 2026-12-25 on a laptop, in the image that is deployed, with Docker limits of 512 MB and 0.1 processor, PostgreSQL in another container without limits. A free server may have a slower processor and a database that is further away, so the first deployment is measured again.

| | Mark | Result |
|---|---|---|
| Ready after | 180 s | 72 s |
| Memory after the start | 450 MB | 131 MB |
| Memory after a minute with 3 visitors | 450 MB | 142 MB |
| First decision | 2 s | 1.25 s |
| Decision, 3 visitors at once | 2 s | p50 0.09 s, p95 1.2 s, slowest 1.8 s |
| Other pages | | p50 0.09 s, p95 0.49 s |

With 2 processors, 18,468 card-testing stories (35 cards each) were played in 45 s. That is far more cards than the in-memory limit of 20,000, so the history was dropped many times. Memory reached 278 MB and nothing failed.

MEASURED again on the same day with the ten stories for Nigeria and 0.1 processor: ready after 72 s, the first decision took 1.40 s, every later one at most 0.29 s, and memory reached 196 MB.

CORRECTED on 2026-12-26: that run was during the day. Between 20:30 and 08:30 in Lagos two stories ended differently, because the models know the hour. Each story now happens at its own hour. Checked at all 24 hours of three days: the same decision every time.

The first version was ready after 54 s, but its first decision took 4.25 s. Now every story is decided three times before the web server starts.

## Limits

| Limit | Value (ASSUMED) |
|---|---|
| Reads per address | 240 per minute |
| Changes per address / for everybody | 30 / 120 per minute |
| Live feeds at the same time | 50 |
| Size of a request | 2 KB |
| Data kept | 24 hours |

MEASURED on Render on 2026-12-26, from two networks: a laptop used up its 30 changes in three minutes in a row, and each time a phone on another network played a story 2 to 4 s later. Visitors are told apart by `CF-Connecting-IP`. The log warns once if a request comes without it.

## Open

- The statistics are counted from the stored decisions on each request, up to 5,000. With a full day of data this is not measured yet.
- Whether every Nigerian mobile network reaches the server on Render. On 2026-12-26 one phone on Airtel saw only recorded decisions, and one on MTN was live. The cause is not known yet.
- The mode with the real services over gRPC.

How to put it online: [deploy-demo.md](deploy-demo.md).
