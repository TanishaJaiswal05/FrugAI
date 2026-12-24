/**
 * Round parts to whole cents so the rounded parts add up to the rounded total.
 *
 * Rounding each part on its own can leave the displayed parts a cent or two
 * away from the displayed total. This uses the largest-remainder method: every
 * part is floored to cents, then the cents still missing go to the parts with
 * the largest fractional remainders. Each part moves at most one cent from its
 * exact value. The engine's exact numbers are untouched; this is display only.
 */
export function allocateCents(parts: number[], total: number): number[] {
  if (parts.length === 0) return [];

  const exact = parts.map((part) => (Number.isFinite(part) ? part * 100 : 0));
  const floors = exact.map((value) => Math.floor(value + 1e-9));
  const targetCents = Math.round((Number.isFinite(total) ? total : 0) * 100);
  let missing = targetCents - floors.reduce((sum, value) => sum + value, 0);

  // Indices by fractional remainder, largest first (stable for ties).
  const order = exact
    .map((value, index) => ({ index, remainder: value - floors[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .map((entry) => entry.index);

  const cents = [...floors];
  for (let i = 0; missing > 0 && i < order.length; i++, missing--) {
    cents[order[i]] += 1;
  }
  for (let i = order.length - 1; missing < 0 && i >= 0; i--, missing++) {
    cents[order[i]] -= 1;
  }

  return cents.map((value) => value / 100);
}
