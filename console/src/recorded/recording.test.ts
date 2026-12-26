import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { expect, test } from 'vitest';
import { RecordedApi, type Recording } from '../api/RecordedApi';
import { parts, zoneOf, zones } from '../ui/scale';
import { LANGUAGES } from '../words/language';
import { verdictOf } from '../words/verdicts';
import file from './recording.json';

const recording = file as unknown as Recording;
const stories = parse(await readFile('../configs/demo/stories.yaml', 'utf8')).stories as { id: string }[];

test('has every story with the words of configs/demo/stories.yaml (npm run record)', () => {
  expect(recording.scenarios.map(({ id, texts }) => ({ id, ...texts }))).toEqual(stories);
});

test.each(Object.entries(recording.runs))('%s has all that the screens show', async (id, run) => {
  const api = new RecordedApi(async () => recording);
  const payment = await api.play(id);
  const decision = await api.decision(payment);
  expect(decision.degraded ?? false, 'recorded without a missing engine').toBe(false);
  const limits = zones(decision.thresholdProfileId);
  if (!limits) throw new Error('run npm run generate');
  const verdict = verdictOf(decision.action);
  expect(zoneOf(decision.riskScore ?? 0, limits)).toBe(verdict);
  const points = parts(decision).reduce((sum, p) => sum + p.points, 0);
  expect(Math.abs(points - (decision.riskScore ?? 0)), 'the parts lead up to the score').toBeLessThanOrEqual(2);
  const warning = await api.warning(payment);
  expect(Object.keys(warning?.texts ?? {}).toSorted()).toEqual(verdict === 'approve' ? [] : LANGUAGES.map((l) => l.id).toSorted());
  expect((await api.payment(payment)).transactionId).toBe(run.payment.transactionId);
});

test('the other screens have their part, and nothing can be changed', async () => {
  const api = new RecordedApi(async () => recording);
  const [cases, rules, hours, hits, models] = await Promise.all([api.cases(), api.rules(), api.hours(), api.ruleHits(), api.models()]);
  for (const part of [cases, rules, hours, hits, models]) expect(part.length).toBeGreaterThan(0);
  for (const { id } of rules) expect((await api.rule(id)).rule_id).toBe(id);
  const known = new Set(rules.map((r) => r.id));
  expect(hits.filter((h) => !known.has(h.ruleId))).toEqual([]);
  for (const c of cases) expect((await api.payment(c.paymentId)).transactionId).toBe(c.paymentId);
  expect(hours.reduce((n, h) => n + h.approved + h.extraCheck + h.review + h.declined, 0)).toBe(Object.keys(recording.runs).length);
  await expect(api.decide()).rejects.toMatchObject({ kind: 'read-only' });
});
