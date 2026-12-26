/** Round steps for a value axis that starts at zero. Counts have no halves. */
export function ticks(max: number, about = 4): number[] {
  const rough = Math.max(max, 1) / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough) ?? rough);
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}
