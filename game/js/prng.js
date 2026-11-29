/* SKYFORGE YARD — deterministic seeded random numbers.
 * One job: give the game repeatable jitter (particles, clouds) without
 * Math.random, so a scene can be rebuilt exactly the same way twice. */
'use strict';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A single shared generator, seeded once per level load so every play of a
 * level starts from the same sequence. */
const YardRandom = (function makeYardRandom() {
  let gen = mulberry32(20261129);
  return {
    reseed: function reseed(seed) { gen = mulberry32(seed); },
    next: function next() { return gen(); },
    range: function range(min, max) { return min + gen() * (max - min); },
    pick: function pick(list) { return list[Math.floor(gen() * list.length)]; }
  };
})();
