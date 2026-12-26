import { expect, test } from 'vitest';
import type { Payment } from '../../api/types';
import { KEPT, merged } from './useFeed';

const payment = (id: number) => ({ transactionId: `p${id}`, decidedAt: new Date(id * 1000).toISOString() }) as Payment;

test('newest first, each payment once', () => {
  expect(merged([payment(2), payment(1)], [payment(3), payment(2)]).map((p) => p.transactionId)).toEqual(['p3', 'p2', 'p1']);
});

test('the list does not grow without end', () => {
  const many = Array.from({ length: KEPT }, (_, i) => payment(i));
  const list = merged(many, [payment(KEPT)]);
  expect(list).toHaveLength(KEPT);
  expect(list[0]?.transactionId).toBe(`p${KEPT}`);
});
