# ADR-032: The console is a static page with two sources of answers

Status: accepted, 2026-12-26
Related: ADR-012, ADR-030. Code: [console](../../console). Deployment: [deploy-demo.md](../11-infrastructure/deploy-demo.md)

## Context

The console must cost nothing, open at once although the free server sleeps, and stay in step with an API that changes.

## Decision

1. **A static page on GitHub Pages**, made with React, TypeScript and Vite. Addresses follow a `#`, because Pages knows only one file.
2. **The screens know an interface, `ConsoleApi`, with two adapters**, as the services do (ADR-012). One asks the server. One answers from a recording of a real run, and only while the server does not answer. Everything recorded says so on the screen.
3. **What the platform already defines is not written twice.** Types come from the OpenAPI file and score limits from `policy.yaml`, by a script that CI repeats. Tests compare the recording with the stories, and the wording with the features, rules and graph patterns: a new one without words fails the build.
4. **A verdict has a shape, not only a colour**: a road sign each. The three engine colours were checked for colour blindness as a set.
5. **The font is Overpass.** Of about 70 open fonts tested it is one of 9 with the Hausa letters (ɓ ɗ ƙ ƴ) and ₦, and it was drawn for road signs.
6. **The page may load its own files and call the API, nothing else** (content security policy). No analytics, no cookies. The theme and the language stay in the browser.

## Rejected

- **Next.js or another server for pages.** A second server to keep awake, for pages that are the same for everybody.
- **Only live answers.** The first visitor of the hour would look at an empty page for a minute.
- **A library of ready components.** Two screens need four controls, and all of them exist in HTML.

## Consequences

- A change of stories, rules or models needs a new recording (`npm run record`). A test finds changed stories; changed scores are not found.
- The console is in English. Stories and messages to customers are in English, Hausa and Nigerian Pidgin.
