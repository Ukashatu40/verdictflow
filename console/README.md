# Console

Watch payments being decided, open one to see why, and work the review queue. Decision behind it: [ADR-032](../docs/adr/ADR-032-console.md).

Needs Node 24 and a running [console-api](../platform/console-api) on port 8090. Without one the console shows recorded decisions.

```bash
npm ci
npm run dev            # http://localhost:5173
npm run check          # generated files, types, lint, unit tests, build
npm run test:browser   # the built console in Chromium, desktop and phone, both themes, with a played server
npm run generate       # after a change of the OpenAPI file, the score limits, the services or the topics
npm run record         # after a change of stories, rules or models; needs console-api
```

| Folder | Content |
|---|---|
| `src/api` | the interface `ConsoleApi`, its live and its recorded adapter, and whether the server is awake |
| `src/screens` | one folder per screen: overview, payments, investigation, cases, rules, analytics, stories, services |
| `src/ui` | shared parts, with `shell`, `charts`, `graph` and `evidence`; colours of both themes and sizes are in `tokens.css` |
| `src/words` | everything the platform says in codes, in words for people |
| `src/generated`, `src/recorded` | written by `scripts/`, never by hand |
| `e2e` | browser tests: every screen on desktop and phone, server asleep or busy, two analysts on one case, keyboard only, accessibility |

Not in the console, because the API does not have it: login, notes on a case, a history of who changed a case, the health of services, more than one day of data.
