import { expect, test } from 'vitest';
import type { Recording } from '../../api/RecordedApi';
import file from '../../recorded/recording.json';
import { FIELD, layout } from './layout';

const pictures = Object.entries((file as unknown as Recording).runs).map(([id, run]) => [id, run.graph] as const);

test.each(pictures)('%s: everything is inside the field and nothing on top of something else', (_, graph) => {
  const points = [...layout(graph).values()];
  expect(points).toHaveLength(graph.nodes.length);
  for (const [i, a] of points.entries()) {
    expect(a.x).toBeGreaterThan(20);
    expect(a.x).toBeLessThan(FIELD.width - 20);
    expect(a.y).toBeGreaterThan(20);
    expect(a.y).toBeLessThan(FIELD.height - 20);
    for (const b of points.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(37);
  }
});

test('a thing without links is still shown', () => {
  const node = (id: string) => ({ id, type: 'Card' as const, label: 'NONE' as const, thisPayment: false });
  expect(layout({ nodes: [node('a'), node('b')], edges: [] }).size).toBe(2);
  expect(layout({ nodes: [], edges: [] }).size).toBe(0);
});
