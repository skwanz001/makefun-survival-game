// Seeded random numbers, so a screenshot preset and a playthrough can be
// replayed exactly: same seed, same valley. The game never calls
// Math.random for world layout, only this generator.
export function makeRng(seed) {
  let s = seed >>> 0;
  if (s === 0) s = 1;
  return {
    // Float in [0, 1).
    next() {
      // mulberry32: small, fast, good enough for scattering trees.
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Integer in [min, max).
    int(min, max) {
      return min + Math.floor(this.next() * (max - min));
    },
    // Float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Pick one element of an array.
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
  };
}
