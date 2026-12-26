/** A piece of a circle around 0,0. Turns are clockwise from the top: 0.25 is on the right. */
export function arc(radius: number, from: number, to: number): string {
  const end = Math.min(to, from + 0.9999); // a whole circle has no beginning and no end, and would not be drawn
  const point = (turn: number) => {
    const angle = 2 * Math.PI * (turn - 0.25);
    return `${(radius * Math.cos(angle)).toFixed(3)} ${(radius * Math.sin(angle)).toFixed(3)}`;
  };
  return `M${point(from)}A${radius} ${radius} 0 ${end - from > 0.5 ? 1 : 0} 1 ${point(end)}`;
}

/** Lays shares of a whole one after the other. Each keeps {@code gap} free, half on each side, and stays visible however small it is. */
export function around(values: readonly number[], gap: number): ({ from: number; to: number } | null)[] {
  const all = values.reduce((a, b) => a + b, 0);
  if (all === 0) return values.map(() => null);
  const used = values.filter((v) => v > 0).length;
  if (used === 1) return values.map((v) => (v > 0 ? { from: 0, to: 1 } : null));
  const least = 0.006;
  const free = 1 - used * (gap + least);
  let at = 0;
  return values.map((v) => {
    if (v === 0) return null;
    const from = at + gap / 2;
    const to = from + least + (free * v) / all;
    at = to + gap / 2;
    return { from, to };
  });
}
