# Console

Play a payment story and see why it is approved, checked, reviewed or declined. Decision behind it: [ADR-032](../docs/adr/ADR-032-console.md).

Needs Node 24 and a running [console-api](../platform/console-api) on port 8090. Without one the console shows recorded decisions.

```bash
npm ci
npm run dev            # http://localhost:5173
npm run check          # generated files, types, lint, unit tests, build
npm run test:browser   # the built console in Chromium, desktop and phone, with a played server
npm run generate       # after a change of the OpenAPI file or the score limits
npm run record         # after a change of stories, rules or models; needs console-api
```

| Folder | Content |
|---|---|
| `src/api` | the interface `ConsoleApi`, its live and its recorded adapter, and whether the server is awake |
| `src/screens` | one file per page |
| `src/ui` | shared parts; colours and sizes are in `tokens.css` |
| `src/words` | everything the platform says in codes, in words for people |
| `src/generated`, `src/recorded` | written by `scripts/`, never by hand |
| `e2e` | browser tests: server asleep, busy or without the payment, keyboard only, accessibility |

Not built yet: review queue, fraud graph, rules and statistics. The API has them already.
