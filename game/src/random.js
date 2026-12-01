// A small deterministic random source: mulberry32. The same seed always gives
// the same stream, so a screenshot query (?shot=...&seed=N) always renders the
// same frame. Live play seeds from Math.random instead.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max). */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry from a weighted table of { kind, weight } pairs. */
export function pickWeighted(random, table) {
  let total = 0;
  for (let i = 0; i < table.length; i += 1) total += table[i].weight;
  let roll = random() * total;
  for (let i = 0; i < table.length; i += 1) {
    roll -= table[i].weight;
    if (roll <= 0) return table[i].kind;
  }
  return table[table.length - 1].kind;
}
