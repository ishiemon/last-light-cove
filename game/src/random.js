// Deterministic seeded PRNG (Mulberry32) — zero Math.random usage in simulation.

export function normalizeSeed(rawSeed) {
  const n = Number(rawSeed);
  if (!Number.isFinite(n)) return 1;
  return (Math.trunc(n) >>> 0) || 1;
}

export function createRng(seed) {
  let state = normalizeSeed(seed);

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextRange(min, max) {
    return min + nextFloat() * (max - min);
  }

  function nextInt(minInclusive, maxInclusive) {
    return Math.floor(nextRange(minInclusive, maxInclusive + 1));
  }

  function pick(items) {
    if (!items || items.length === 0) return undefined;
    return items[nextInt(0, items.length - 1)];
  }

  return {
    nextFloat,
    nextRange,
    nextInt,
    pick,
    getState: () => state,
  };
}
