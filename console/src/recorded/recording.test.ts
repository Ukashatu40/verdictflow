import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { expect, test } from 'vitest';
import { RecordedApi, type Recording } from '../api/RecordedApi';
import { parts, zoneOf, zones } from '../ui/road';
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
