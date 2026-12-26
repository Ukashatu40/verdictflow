import { expect, test } from 'vitest';
import type { HourCount, Payment } from '../api/types';
import { ticks } from '../ui/charts/ticks';
import { asPoints, averageRisk, byChannel, byHour, byScore, byTown, declinedValue, inGroups, shares, sum, totals, typesByHour, wholeValue } from './stats';

const NOW = Date.parse('2026-12-26T12:34:00Z');
const hour = (iso: string, channel: HourCount['channel'], approved: number, declined = 0): HourCount => ({ hour: iso, channel, approved, extraCheck: 0, review: 0, declined, value: 100 * (approved + declined), declinedValue: 100 * declined });
const HOURS = [hour('2026-12-26T12:00:00Z', 'CHANNEL_USSD', 1, 2), hour('2026-12-26T12:00:00Z', 'CHANNEL_ECOMMERCE', 4), hour('2026-12-25T13:00:00Z', 'CHANNEL_USSD', 5)];

test('24 hours that end now, with the empty ones', () => {
  const columns = byHour(HOURS, NOW);
  expect(columns).toHaveLength(24);
  expect(columns.at(-1)?.counts).toMatchObject({ approve: 5, decline: 2 });
  expect(columns[0]?.counts.approve).toBe(5);
  expect(columns.reduce((n, c) => n + sum(c.counts), 0)).toBe(sum(totals(HOURS)));
});

test('the empty hours before the first payment are left out, but not all of them', () => {
  expect(byHour(HOURS.slice(0, 2), NOW)).toHaveLength(8);
  expect(byHour([], NOW)).toHaveLength(8);
});

test('towns by payments, and groups from old to new', () => {
  const payment = (city: string, riskScore: number, action = 'DECISION_ACTION_AUTO_APPROVE') => ({ city, riskScore, action }) as Payment;
  const newestFirst = [payment('Kano', 1000, 'DECISION_ACTION_AUTO_DECLINE'), payment('Jos', 4), payment('Kano', 2), payment('Kano', 0)];
  expect(byTown(newestFirst)).toEqual([{ name: 'Kano', payments: 3, declined: 1 }, { name: 'Jos', payments: 1, declined: 0 }]);
  expect(inGroups(newestFirst, 2, averageRisk)).toEqual([1, 502]);
  expect(inGroups([], 2, averageRisk)).toEqual([]);
});

test('the same day as lines: one for each verdict, or one for each type', () => {
  const columns = byHour(HOURS, NOW);
  expect(asPoints(columns).map((p) => p.values)).toEqual(columns.map((c) => c.counts));
  const types = typesByHour(HOURS, NOW);
  expect(types.map((p) => p.id)).toEqual(columns.map((c) => c.id));
  expect(types.map((p) => Object.values(p.values).reduce((a, b) => a + b, 0))).toEqual(columns.map((c) => sum(c.counts)));
});

test('the value of a day', () => {
  expect([wholeValue(HOURS), declinedValue(HOURS)]).toEqual([1200, 200]);
});

test('shares among the last payments, oldest first, and none before there are five', () => {
  const payment = (n: number, action = 'DECISION_ACTION_AUTO_APPROVE') => ({ transactionId: `${n}`, decidedAt: `${n}`, action }) as Payment;
  const newestFirst = [payment(7, 'DECISION_ACTION_AUTO_DECLINE'), ...[6, 5, 4, 3, 2, 1].map((n) => payment(n))];
  const points = shares(newestFirst, 5, 10);
  expect(points.map((p) => p.id)).toEqual(['5', '6', '7']);
  const { approve = 0, decline = 0 } = points.at(-1)?.shares ?? {};
  expect(decline, 'the newest of five weighs 5 of 5 + 4 + 3 + 2 + 1').toBeCloseTo(100 / 3);
  expect(approve + decline).toBeCloseTo(100);
  expect(shares(newestFirst.slice(3), 5, 10)).toEqual([]);
});

test('the busiest type first', () => {
  expect(byChannel(HOURS).map((c) => [c.channel, sum(c.counts)])).toEqual([['CHANNEL_USSD', 8], ['CHANNEL_ECOMMERCE', 4]]);
});

test('every score has a place, also 0 and 1000', () => {
  const columns = byScore([0, 49, 50, 1000].map((riskScore) => ({ riskScore, action: 'DECISION_ACTION_AUTO_DECLINE' }) as Payment));
  expect([columns[0], columns[1], columns.at(-1)].map((c) => c?.counts.decline)).toEqual([2, 1, 1]);
});

test.each([[0, [0, 1]], [3, [0, 1, 2, 3]], [7, [0, 2, 4, 6, 8]], [830, [0, 500, 1000]]])('axis for %i', (max, expected) => {
  expect(ticks(max)).toEqual(expected);
});
