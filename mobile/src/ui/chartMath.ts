/** A tidy top value for a chart's scale (4, 5, 10, 20, 25, 50, 100 …) that is at least the biggest bar. */
export function niceTop(m: number): number {
  if (m <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(m)));
  const f = m / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
