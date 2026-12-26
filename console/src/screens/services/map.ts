import { CALLS } from '../../generated/architecture';

/** Where each service stands: a payment enters on the left, and what is learnt from it leaves on the right. */
export const PLACES: Record<string, [x: number, y: number]> = {
  'gateway-guard': [0, 0],
  'api-gateway': [0, 1.2],
  'detection-probe': [0, 3.5],
  'transaction-ingestion': [1, 0.3],
  'risk-scoring': [2, 1.2],
  'rule-engine': [3, 0.2],
  'anomaly-detection': [3, 1.2],
  'graph-analysis': [3, 2.2],
  'feature-store': [4, 0.7],
  analytics: [4, 2.4],
  'reference-data': [1, 3.5],
  'customer-profile': [2, 3.5],
  'case-management': [3, 3.5],
  notification: [4, 3.5],
  'audit-compliance': [4, 4.5],
};
export const BOX = { width: 172, height: 50 };
const STEP = { x: 230, y: 86 };
export const SIZE = { width: 4 * STEP.x + BOX.width, height: 4.5 * STEP.y + BOX.height };

export function cornerOf(id: string) {
  const [x, y] = PLACES[id] ?? [0, 4];
  return { x: x * STEP.x, y: y * STEP.y };
}

/** One line per pair of services, however many calls there are. The guard and the probe are not in the call policies. */
export const LINES: readonly { from: string; to: string; onDecisionPath: boolean }[] = [
  ...new Map(CALLS.toSorted((a, b) => Number(a.onDecisionPath) - Number(b.onDecisionPath)).map((c) => [`${c.from}>${c.to}`, { from: c.from, to: c.to, onDecisionPath: c.onDecisionPath }])).values(),
];

/** From edge to edge in a soft bend. */
export function pathOf(from: string, to: string): string {
  const a = cornerOf(from);
  const b = cornerOf(to);
  const middle = { y: BOX.height / 2, x: BOX.width / 2 };
  if (Math.abs(a.x - b.x) < BOX.width) {
    const down = b.y > a.y;
    return `M${a.x + middle.x} ${a.y + (down ? BOX.height : 0)}L${b.x + middle.x} ${b.y + (down ? 0 : BOX.height)}`;
  }
  const right = b.x > a.x;
  const start = { x: a.x + (right ? BOX.width : 0), y: a.y + middle.y };
  const end = { x: b.x + (right ? 0 : BOX.width), y: b.y + middle.y };
  const bend = (end.x - start.x) / 2;
  return `M${start.x} ${start.y}C${start.x + bend} ${start.y} ${end.x - bend} ${end.y} ${end.x} ${end.y}`;
}
