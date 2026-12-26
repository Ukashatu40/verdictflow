import { expect, test } from 'vitest';
import type { Payment } from '../../api/types';
import { countByVerdict, matching, PAGE, pageOf, selectionOf } from './select';

const NOW = Date.parse('2026-12-26T12:00:00Z');
const payment = (id: number, more: Partial<Payment> = {}): Payment =>
  ({ transactionId: `p${id}`, decidedAt: new Date(NOW - id * 60_000).toISOString(), amountMinor: String(id * 100), riskScore: id, merchantName: 'Example Bank', city: 'Lagos', channel: 'CHANNEL_BANK_TRANSFER', action: 'DECISION_ACTION_AUTO_APPROVE', reasonCodes: [], ...more }) as Payment;
const ask = (query: string) => selectionOf(new URLSearchParams(query));

test('every word must fit, in the reference, shop, city or rules', () => {
  const all = [payment(1), payment(2, { city: 'Kano', reasonCodes: ['RULE_TRF-001'] })];
  const ids = (q: string) => matching(all, ask(`q=${encodeURIComponent(q)}`), NOW).map((p) => p.transactionId);
  expect(ids('')).toEqual(['p1', 'p2']);
  expect(ids('kano trf-001')).toEqual(['p2']);
  expect(ids('lagos trf-001')).toEqual([]);
  expect(ids('P1')).toEqual(['p1']);
});

test('time and type limit the list', () => {
  const all = [payment(5), payment(30), payment(6, { channel: 'CHANNEL_USSD' })];
  expect(matching(all, ask('minutes=15'), NOW)).toHaveLength(2);
  expect(matching(all, ask('minutes=15&channel=CHANNEL_USSD'), NOW)).toHaveLength(1);
});

test('sorts by number, not by text', () => {
  const all = [payment(9), payment(10), payment(100)];
  expect(pageOf(all, ask('sort=amount')).rows.map((p) => p.transactionId)).toEqual(['p100', 'p10', 'p9']);
  expect(pageOf(all, ask('sort=risk&order=rising')).rows.map((p) => p.transactionId)).toEqual(['p9', 'p10', 'p100']);
  expect(pageOf(all, ask('')).rows[0]?.transactionId, 'newest first').toBe('p9');
});

test('a page beyond the end becomes the last one, and nonsense becomes the default', () => {
  const all = Array.from({ length: PAGE + 1 }, (_, i) => payment(i + 1));
  expect(pageOf(all, ask('page=9'))).toMatchObject({ page: 2, pages: 2, all: PAGE + 1 });
  expect(pageOf(all, ask('page=9')).rows).toHaveLength(1);
  expect(ask('page=-3&sort=x&verdict=y&minutes=z')).toMatchObject({ page: 1, sort: 'time', verdict: 'all', minutes: 0 });
});

test('counts per verdict', () => {
  expect(countByVerdict([payment(1), payment(2, { action: 'DECISION_ACTION_MANUAL_REVIEW' })])).toEqual({ approve: 1, 'extra-check': 0, review: 1, decline: 0 });
});
