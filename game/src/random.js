// Deterministic seeded randomness. Every chapter of the atlas is generated
// from a fixed seed, so a page always draws itself the same way — and the
// screenshot scenes can stage the exact same maze on every run.

/** Hash a string or number seed into a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Mulberry32: a tiny, fast, well-distributed seeded generator. */
export function createRandom(seed) {
  let state = hashSeed(seed) || 1;
  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next: nextFloat,
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(nextFloat() * (max - min + 1));
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + nextFloat() * (max - min);
    },
    pick(items) {
      return items[Math.floor(nextFloat() * items.length)];
    },
    /** In-place Fisher–Yates shuffle driven by this generator. */
    shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    },
  };
}
