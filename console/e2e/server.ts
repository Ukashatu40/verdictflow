import { readFileSync } from 'node:fs';
import { type Page, test as base, expect } from '@playwright/test';
import type { Recording } from '../src/api/RecordedApi';

const recording = JSON.parse(readFileSync(new URL('../src/recorded/recording.json', import.meta.url), 'utf8')) as Recording;
const headers = { 'Access-Control-Allow-Origin': '*' };
export const runs = recording.runs;

/** Plays console-api with the recorded answers. {@code broken} can be changed while a test runs. */
export class Server {
  asleep = false;
  broken = new Map<string, number>();

  async attach(page: Page) {
    await page.route('http://api.test/**', async (route) => {
      const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
      if (this.asleep) return route.abort('connectionrefused');
      for (const [start, status] of this.broken) if (path.startsWith(start)) return route.fulfill({ status, json: { code: 1, message: 'x' }, headers });
      if (path === '/decisions/stream') {
        const line = { ...runs['transfer-scam']?.payment, transactionId: 'fresh', decidedAt: new Date().toISOString() };
        return route.fulfill({ contentType: 'text/event-stream', body: `retry: 60000\nevent: decision\ndata: ${JSON.stringify(line)}\n\n`, headers });
      }
      const json = this.#answer(path);
      return json ? route.fulfill({ json, headers }) : route.fulfill({ status: 404, json: { code: 5, message: 'no such' }, headers });
    });
  }

  #answer(path: string): unknown {
    const all = Object.values(runs);
    if (path === '/scenarios') return { scenarios: recording.scenarios };
    if (path === '/decisions') return { decisions: all.map((r) => r.payment) };
    const [, kind, id = '', part] = path.split('/');
    if (kind === 'scenarios') return runs[id]?.score.explanation;
    const run = all.find((r) => r.payment.transactionId === id);
    return part === 'risk-score' ? run?.score : part === 'warning' ? run?.warning : run?.payment;
  }
}

/** Every test fails on an error in the console of the browser: a crash, or something the content security policy refused. */
export const test = base.extend<{ server: Server }>({
  server: [async ({ page }, run) => {
    const server = new Server();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()));
    await server.attach(page);
    await run(server);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };
