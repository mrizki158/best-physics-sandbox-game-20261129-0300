// A tiny deterministic random-number generator (mulberry32). The game seeds
// it once per scene, so a screenshot setup replays exactly the same way
// every time it is loaded — no wall clock, no Math.random in the sim.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from a seeded generator. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick a float in [min, max) from a seeded generator. */
export function rangeFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Turn a short string into a numeric seed. */
export function seedFromString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
