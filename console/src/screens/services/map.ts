import { CALLS, SERVICES, TOPICS } from '../../generated/architecture';

/** What a payment waits for stands above the bus, from left to right as the payment travels. What learns from it stands below. */
export const PLACES: Record<string, [column: number, row: number]> = {
  'gateway-guard': [0, 0],
  'api-gateway': [0, 1],
  'transaction-ingestion': [1, 1],
  'reference-data': [2, 0],
  'risk-scoring': [2, 1],
  'customer-profile': [2, 2],
  'rule-engine': [3, 0],
  'anomaly-detection': [3, 1],
  'graph-analysis': [3, 2],
  'feature-store': [4, 1],
  'detection-probe': [0, 4],
  'case-management': [1, 4],
  notification: [2, 4],
  analytics: [3, 4],
  'audit-compliance': [4, 4],
};
export const LANES = ['Way in', 'Intake', 'Decision', 'Engines', 'Memory'];
export const BOX = { width: 178, height: 58 };
const STEP = { x: 236, y: 92 };
const HEAD = 34;
export const SIZE = { width: 4 * STEP.x + BOX.width, height: HEAD + 4 * STEP.y + BOX.height };
export const BUS = { y: HEAD + 3 * STEP.y + 10, height: 32 };

export const laneAt = (column: number) => column * STEP.x;
export function cornerOf(id: string) {
  const [x, y] = PLACES[id] ?? [0, 4];
  return { x: x * STEP.x, y: HEAD + y * STEP.y };
}

/** One line per pair of services, however many calls there are. The guard and the probe are not in the call policies. */
export const LINES: readonly { from: string; to: string; onDecisionPath: boolean }[] = [
  ...new Map(CALLS.toSorted((a, b) => Number(a.onDecisionPath) - Number(b.onDecisionPath)).map((c) => [`${c.from}>${c.to}`, { from: c.from, to: c.to, onDecisionPath: c.onDecisionPath }])).values(),
];

const EVERY = 4;
export const isWrittenByAll = (topic: (typeof TOPICS)[number]) => topic.from.length > EVERY;
export const writes = (id: string) => TOPICS.filter((t) => t.from.includes(id));
export const reads = (id: string) => TOPICS.filter((t) => t.to.includes(id));

/** The connections of a service to the bus: writing on the left, reading on the right, so that both can be seen. */
export const TAPS = SERVICES.flatMap(({ id }) => {
  const { x, y } = cornerOf(id);
  const below = y > BUS.y;
  const edge = below ? y : y + BOX.height;
  const bus = below ? BUS.y + BUS.height : BUS.y;
  const tap = (kind: 'writes' | 'reads') => ({ id, kind, x: x + BOX.width / 2 + (kind === 'writes' ? -12 : 12), from: kind === 'writes' ? edge : bus, to: kind === 'writes' ? bus : edge });
  return [...(writes(id).length > 0 ? [tap('writes')] : []), ...(reads(id).length > 0 ? [tap('reads')] : [])];
});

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
