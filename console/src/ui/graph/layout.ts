import type { Neighbourhood } from '../../api/types';

export interface Point {
  x: number;
  y: number;
}

/** Width and height of the drawing. Rings are pressed flat, because a page is wider than high. */
export const FIELD = { width: 760, height: 380 };
const MARGIN = { x: 56, y: 44 };

/** A handful of things needs no high field. */
export const heightFor = (things: number) => (things <= 6 ? 250 : FIELD.height);

/**
 * Puts what most things are linked to in the middle, and everything else on rings by its distance in links. Each branch gets a
 * share of the circle by the number of its leaves, so the branches keep apart. The same picture always looks the same.
 */
export function layout({ nodes, edges }: Pick<Neighbourhood, 'nodes' | 'edges'>): Map<string, Point> {
  const links = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const { from, to } of edges) {
    links.get(from)?.push(to);
    links.get(to)?.push(from);
  }
  const degree = (id: string) => links.get(id)?.length ?? 0;
  const placed = new Map<string, Point>();
  const centre = nodes.toSorted((a, b) => degree(b.id) - degree(a.id) || Number(b.thisPayment) - Number(a.thisPayment))[0];
  if (!centre) return placed;

  const children = new Map<string, string[]>();
  const depth = new Map([[centre.id, 0]]);
  const queue = [centre.id];
  // Nodes without a path to the middle hang on it without a line, so that nothing is lost.
  for (const orphan of [null, ...nodes.map((n) => n.id)]) {
    if (orphan && !depth.has(orphan)) {
      depth.set(orphan, 1);
      children.set(centre.id, [...(children.get(centre.id) ?? []), orphan]);
      queue.push(orphan);
    }
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      for (const next of links.get(id) ?? []) {
        if (depth.has(next)) continue;
        depth.set(next, (depth.get(id) ?? 0) + 1);
        children.set(id, [...(children.get(id) ?? []), next]);
        queue.push(next);
      }
    }
  }

  const leaves = (id: string): number => (children.get(id) ?? []).reduce((sum, c) => sum + leaves(c), 0) || 1;
  const rings = Math.max(...depth.values(), 1);
  const place = (id: string, from: number, to: number) => {
    const angle = (from + to) / 2;
    const ring = depth.get(id) ?? 0;
    // The first ring is the fullest, so it gets more than its share of the way out.
    const reach = ring === 0 ? 0 : rings === 1 ? 1 : 0.5 + (0.5 * (ring - 1)) / (rings - 1);
    placed.set(id, { x: Math.cos(onEllipse(angle)) * reach, y: Math.sin(onEllipse(angle)) * reach });
    let start = from;
    for (const child of children.get(id) ?? []) {
      const share = ((to - from) * leaves(child)) / leaves(id);
      place(child, start, start + share);
      start += share;
    }
  };
  // Starts at the top, so two branches lie side by side: the field is wider than high.
  place(centre.id, -Math.PI / 2, 1.5 * Math.PI);
  return fitted(placed);
}

/** The way around a flat ring from the right end, step by step. */
const STEPS = 720;
const WAY = [0];
for (let i = 1; i <= STEPS; i++) {
  const t = (2 * Math.PI * (i - 0.5)) / STEPS;
  WAY.push((WAY[i - 1] ?? 0) + Math.hypot(FIELD.width * Math.sin(t), FIELD.height * Math.cos(t)));
}
const ROUND = WAY[STEPS] ?? 1;

/** Equal angles crowd at the ends of a flat ring. This turns a share of the circle into the same share of the way around the ring. */
function onEllipse(angle: number): number {
  const share = angle / (2 * Math.PI) - Math.floor(angle / (2 * Math.PI));
  return (2 * Math.PI * WAY.findIndex((w) => w >= share * ROUND)) / STEPS;
}

/** Fills the field, but does not blow up a picture of three things. */
function fitted(points: Map<string, Point>): Map<string, Point> {
  const all = [...points.values()];
  const axis = (pick: (p: Point) => number, room: number, margin: number) => {
    const low = Math.min(...all.map(pick));
    const high = Math.max(...all.map(pick));
    const scale = Math.min((room - 2 * margin) / (high - low || 1), room * (0.25 + all.length * 0.05));
    return (p: Point) => room / 2 + (pick(p) - (low + high) / 2) * scale;
  };
  const x = axis((p) => p.x, FIELD.width, MARGIN.x);
  const y = axis((p) => p.y, FIELD.height, MARGIN.y);
  return new Map([...points].map(([id, p]) => [id, { x: x(p), y: y(p) }]));
}
