export interface Point {
  x: number;
  y: number;
}

/**
 * A soft line through all points that never goes above or below them (monotone cubic, Fritsch and Carlson 1980). An ordinary
 * spline would swing below zero after a fall, and show a share that never was.
 */
export function smooth(points: readonly Point[]): string {
  const [first] = points;
  if (!first) return '';
  const n = points.length;
  const at = (i: number) => points[i] ?? first;
  const slope = Array.from({ length: n - 1 }, (_, i) => (at(i + 1).y - at(i).y) / (at(i + 1).x - at(i).x));
  const tangent = points.map((_, i) => {
    const before = slope[i - 1];
    const after = slope[i];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const f = (v: number) => Number(v.toFixed(3));
  let d = `M${f(first.x)} ${f(first.y)}`;
  for (let i = 0; i < n - 1; i++) {
    const [a, b] = [at(i), at(i + 1)];
    const third = (b.x - a.x) / 3;
    d += `C${f(a.x + third)} ${f(a.y + third * (tangent[i] ?? 0))} ${f(b.x - third)} ${f(b.y - third * (tangent[i + 1] ?? 0))} ${f(b.x)} ${f(b.y)}`;
  }
  return d;
}

/** Moves labels apart that would lie on top of each other. All values are places on one axis, and the order stays. */
export function apart(places: readonly number[], gap: number, end: number): number[] {
  const order = places.map((_, i) => i).toSorted((a, b) => (places[a] ?? 0) - (places[b] ?? 0));
  const result = [...places];
  let least = 0;
  for (const i of order) {
    result[i] = Math.max(result[i] ?? 0, least);
    least = (result[i] ?? 0) + gap;
  }
  let most = end;
  for (const i of order.toReversed()) {
    result[i] = Math.min(result[i] ?? 0, most);
    most = (result[i] ?? 0) - gap;
  }
  return result;
}
