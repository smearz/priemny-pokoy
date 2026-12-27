'use strict';
// Classic script so file:// works without an ES module loader. Mulberry32 for seeded runs.
function clinicRng(seed) {
  if (seed === undefined) return () => Math.random();
  if (!Number.isSafeInteger(seed)) throw new TypeError('Expected an integer seed');
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ state >>> 15, 1 | state);
    x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}
if (typeof module !== 'undefined') module.exports = clinicRng;
