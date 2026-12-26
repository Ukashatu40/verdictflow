import { expect, test } from 'vitest';
import type { Recording } from '../../api/RecordedApi';
import file from '../../recorded/recording.json';
import { arc, around } from './arc';
import { MAP, placeOf } from './nigeria';
import { apart, smooth } from './smooth';

test('shares go around once, and a tiny one can still be seen', () => {
  const pieces = around([998, 1, 0, 1], 0.012);
  expect(pieces[2]).toBeNull();
  const lengths = pieces.map((p) => (p ? p.to - p.from : 0));
  expect(Math.min(...lengths.filter((l) => l > 0))).toBeGreaterThan(0.005);
  expect(lengths.reduce((a, b) => a + b, 0) + 3 * 0.012).toBeCloseTo(1);
});

test('one share is the whole ring, and nothing is no ring', () => {
  expect(around([0, 5], 0.012)).toEqual([null, { from: 0, to: 1 }]);
  expect(around([0, 0], 0.012)).toEqual([null, null]);
});

test('a quarter ends on the right', () => {
  expect(arc(10, 0, 0.25)).toBe('M0.000 -10.000A10 10 0 0 1 10.000 0.000');
});

test('a soft line stays between its points', () => {
  const ys = [...smooth([0, 40, 40, 0, 0, 100].map((y, x) => ({ x, y }))).matchAll(/[\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]));
  expect(Math.min(...ys)).toBe(0);
  expect(Math.max(...ys)).toBe(100);
  expect(smooth([])).toBe('');
});

test('labels keep apart and inside', () => {
  expect(apart([10, 98, 99, 97], 8, 100)).toEqual([10, 92, 100, 84]);
  expect(apart([0, 50], 8, 100)).toEqual([0, 50]);
});

test('every town of the recording is on the map', () => {
  for (const { payment } of Object.values((file as unknown as Recording).runs)) {
    const at = placeOf(payment.city);
    if (!at) throw new Error(`${payment.city} is not on the map`);
    expect(at.x > 0 && at.x < MAP.width && at.y > 0 && at.y < MAP.height).toBe(true);
  }
  expect(placeOf('Atlantis')).toBeNull();
});
