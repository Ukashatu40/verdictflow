import { readFileSync } from 'node:fs';
import { type Page, test as base, expect } from '@playwright/test';
import type { Recording } from '../src/api/RecordedApi';

const recording = JSON.parse(readFileSync(new URL('../src/recorded/recording.json', import.meta.url), 'utf8')) as Recording;
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
export const runs = recording.runs;
/** The browser believes that the recording was made five minutes ago. Otherwise the last 24 hours would soon be empty. */
export const NOW = Date.parse(recording.recordedAt) + 5 * 60_000;

type Case = NonNullable<Recording['cases']['cases']>[number];
const METRICS: Record<string, unknown> = {
  DASHBOARD_VIEW_FRAUD_STATISTICS: recording.metrics.hours,
  DASHBOARD_VIEW_RULE_EFFECTIVENESS: recording.metrics.ruleHits,
  DASHBOARD_VIEW_MODEL_PERFORMANCE: recording.metrics.models,
};

/** Plays console-api with the recorded answers. {@code broken} can be changed while a test runs. */
export class Server {
  asleep = false;
  broken = new Map<string, number>();
  cases: Case[] = structuredClone(recording.cases.cases ?? []);

  async attach(page: Page) {
    await page.route('http://api.test/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.replace('/api/v1', '');
      if (this.asleep) return route.abort('connectionrefused');
      for (const [start, status] of this.broken) if (path.startsWith(start)) return route.fulfill({ status, json: { code: 1, message: 'x' }, headers });
      if (path === '/decisions/stream') {
        const line = { ...runs['transfer-scam']?.payment, transactionId: 'fresh', decidedAt: new Date(NOW).toISOString() };
        return route.fulfill({ contentType: 'text/event-stream', body: `retry: 60000\nevent: decision\ndata: ${JSON.stringify(line)}\n\n`, headers });
      }
      const change = /^\/cases\/([^/]+)\/(assignment|decision)$/.exec(path);
      if (change && route.request().method() === 'POST') {
        const { status, json } = this.#change(change[1] ?? '', route.request().postDataJSON() as Record<string, string | number>);
        return route.fulfill({ status, json, headers });
      }
      const json = this.#answer(path, url.searchParams);
      return json ? route.fulfill({ json, headers }) : route.fulfill({ status: 404, json: { code: 5, message: 'no such' }, headers });
    });
  }

  /** What another analyst does at the same moment. */
  somebodyElseTakes(caseId: string) {
    this.#change(caseId, { analystId: 'analyst-3', expectedVersion: this.cases.find((c) => c.caseId === caseId)?.version ?? '' });
  }

  #change(caseId: string, body: Record<string, string | number>) {
    const file = this.cases.find((c) => c.caseId === caseId);
    if (!file) return { status: 404, json: { code: 5, message: 'no such' } };
    if (String(body.expectedVersion) !== String(file.version)) return { status: 409, json: { code: 10, message: 'changed' } };
    file.version = String(Number(file.version) + 1);
    if (body.analystId) Object.assign(file, { assigneeId: body.analystId, status: 'CASE_STATUS_ASSIGNED' });
    else Object.assign(file, { disposition: body.disposition, status: body.disposition === 'CASE_DISPOSITION_ESCALATED' ? 'CASE_STATUS_ESCALATED' : 'CASE_STATUS_RESOLVED' });
    return { status: 200, json: { case: file } };
  }

  #answer(path: string, search: URLSearchParams): unknown {
    const all = Object.values(runs);
    if (path === '/scenarios') return { scenarios: recording.scenarios };
    if (path === '/decisions') return { decisions: all.map((r) => r.payment) };
    if (path === '/cases') return { cases: this.cases };
    if (path === '/rules') return recording.rules;
    if (path === '/dashboard/metrics') return METRICS[search.get('view') ?? ''];
    const [, kind, id = '', part] = path.split('/');
    if (kind === 'scenarios') return runs[id]?.score.explanation;
    if (kind === 'rules') return recording.definitions[id];
    const run = all.find((r) => r.payment.transactionId === id);
    return part === 'risk-score' ? run?.score : part === 'warning' ? run?.warning : part === 'graph' ? run?.graph : run?.payment;
  }
}

/** Every test fails on an error in the console of the browser: a crash, or something the content security policy refused. */
export const test = base.extend<{ server: Server }>({
  server: [async ({ page }, run) => {
    const server = new Server();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()));
    await page.clock.setFixedTime(NOW);
    await server.attach(page);
    await run(server);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };
