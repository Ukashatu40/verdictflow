# ADR-032: The console is a static page with two sources of answers

Status: accepted, 2026-12-26
Related: ADR-012, ADR-030. Code: [console](../../console). Deployment: [deploy-demo.md](../11-infrastructure/deploy-demo.md)

## Context

The console must cost nothing, open at once although the free server sleeps, and stay in step with an API that changes.

## Decision

1. **A static page on GitHub Pages**, made with React, TypeScript and Vite. Addresses follow a `#`, because Pages knows only one file.
2. **The screens know an interface, `ConsoleApi`, with two adapters**, as the services do (ADR-012). One asks the server. One answers from a recording of a real run, and only while the server does not answer. Everything recorded says so on the screen.
3. **What the platform already defines is not written twice.** Types come from the OpenAPI file and score limits from `policy.yaml`, by a script that CI repeats. Tests compare the recording with the stories, and the wording with the features, rules and graph patterns: a new one without words fails the build.
4. **A verdict has an icon and a word, not only a colour.** The four verdict colours and the three engine colours were each checked for colour blindness as a set, against the background of each theme.
5. **The font is Inter**, with Geist Mono for references. Of about 70 open fonts tested, 9 have the Hausa letters (ɓ ɗ ƙ ƴ) and ₦. Inter also has figures of equal width, which columns of amounts need.
6. **Dark, with a light theme behind a button.** The console is a screen for watching, so it opens dark. The light theme is for bright rooms and has its own colours, not inverted ones. Every colour is a token with a value for each theme, and the browser tests check the contrast of every screen in both. *(Changed: at first there was only the dark theme.)*
7. **The map of the services is drawn from the configuration files** and shows no health, because nothing in the demo measures the services.
8. **The page may load its own files and call the API, nothing else** (content security policy). No analytics, no cookies. The language, the theme, the kind of the risk pulse and the width of the menu stay in the browser.
9. **The map of Nigeria is a file of dots**, made once from the outlines of Natural Earth (public domain). No map service is asked, so nobody learns who looks at the console.

## Rejected

- **Next.js or another server for pages.** A second server to keep awake, for pages that are the same for everybody.
- **Only live answers.** The first visitor of the hour would look at an empty page for a minute.
- **A library of ready components or charts.** The controls exist in HTML, and each chart here is one small file that knows the four verdicts. A library would be larger than the rest of the console. Only the icons come from a library (lucide, ISC licence).

## Consequences

- A change of stories, rules or models needs a new recording (`npm run record`). A test finds changed stories; changed scores are not found.
- There is no login. Everybody shares the review queue and picks one of three invented analysts.
- The console is in English. Stories and messages to customers are in English, Hausa and Nigerian Pidgin.
