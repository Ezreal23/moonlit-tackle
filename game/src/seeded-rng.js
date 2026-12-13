// seeded-rng.js — deterministic randomness for Moonlit Tackle.
// One job: turn a numeric seed into a repeatable stream of numbers, so a
// ?seed=N link, a screenshot scene and a logic test all see the same lake.
(function (global) {
  'use strict';

  // mulberry32: tiny, fast, good enough distribution for fish behaviour.
  function makeRng(seed) {
    var state = (seed >>> 0) || 1;
    function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      range: function (lo, hi) { return lo + next() * (hi - lo); },
      int: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
      chance: function (p) { return next() < p; },
      pick: function (list) { return list[Math.floor(next() * list.length)]; },
      // Weighted pick: items carry a numeric `weight` field.
      weighted: function (items) {
        var total = 0, i;
        for (i = 0; i < items.length; i++) total += Math.max(0, items[i].weight);
        var roll = next() * total;
        for (i = 0; i < items.length; i++) {
          roll -= Math.max(0, items[i].weight);
          if (roll <= 0) return items[i];
        }
        return items[items.length - 1];
      },
      get state() { return state; }
    };
  }

  // Accept ?seed=moon, ?seed=42, anything: hash text seeds to a number.
  function seedFromString(text) {
    if (text === null || text === undefined || text === '') return 20261213;
    var asNumber = Number(text);
    if (isFinite(asNumber)) return Math.floor(Math.abs(asNumber)) || 1;
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  global.MT = global.MT || {};
  global.MT.makeRng = makeRng;
  global.MT.seedFromString = seedFromString;
})(typeof window !== 'undefined' ? window : globalThis);
