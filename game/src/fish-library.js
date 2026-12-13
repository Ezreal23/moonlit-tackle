// fish-library.js — every creature (and piece of junk) in the lake.
// One job: the species table and the weighted draw that decides what bites.
// shape/pattern/colour drive the renderer; strength/jump drive the fight;
// depth/bait/weather drive how likely each species is to show up.
(function (global) {
  'use strict';

  // rarity: common | uncommon | rare | legendary | junk
  // depth: 0 shallow (short cast) .. 1 deep (long cast)
  // bait: 0 worm, 1 glow grub, 2 moon shrimp, 3 star paste (best match wins)
  var SPECIES = [
    { id: 'pond-minnow',   name: 'Pond Minnow',    rarity: 'common',    shape: 'slim',  pattern: 'stripe', color: '#9fc6d8', belly: '#e8f4f8', accent: '#4d7d94', kg: [0.08, 0.4],  coinsPerKg: 26,  strength: 0.25, jump: 0.15, depth: 0.1,  bait: 0, base: 30 },
    { id: 'reed-perch',    name: 'Reed Perch',     rarity: 'common',    shape: 'round', pattern: 'bars',   color: '#7fae5a', belly: '#e6efc8', accent: '#3f6128', kg: [0.3, 1.6],   coinsPerKg: 34,  strength: 0.45, jump: 0.3,  depth: 0.25, bait: 0, base: 26 },
    { id: 'dusk-bream',    name: 'Dusk Bream',     rarity: 'common',    shape: 'flat',  pattern: 'plain',  color: '#b08a4f', belly: '#f0dfba', accent: '#6e5226', kg: [0.5, 2.8],   coinsPerKg: 30,  strength: 0.5,  jump: 0.1,  depth: 0.4,  bait: 0, base: 22 },
    { id: 'lantern-tetra', name: 'Lantern Tetra',  rarity: 'uncommon',  shape: 'slim',  pattern: 'glow',   color: '#ffb84d', belly: '#fff0c9', accent: '#c96a12', kg: [0.1, 0.6],   coinsPerKg: 120, strength: 0.35, jump: 0.55, depth: 0.3,  bait: 1, base: 13 },
    { id: 'moon-carp',     name: 'Moon Carp',      rarity: 'uncommon',  shape: 'round', pattern: 'scales', color: '#d9c9a3', belly: '#faf3df', accent: '#9a7f4a', kg: [1.2, 6.5],   coinsPerKg: 44,  strength: 0.8,  jump: 0.35, depth: 0.55, bait: 0, base: 15 },
    { id: 'whisker-cat',   name: 'Whisker Catfish',rarity: 'uncommon',  shape: 'cat',   pattern: 'plain',  color: '#5d6b7a', belly: '#c3ccd4', accent: '#2e3944', kg: [1.5, 9.0],   coinsPerKg: 40,  strength: 1.05, jump: 0.08, depth: 0.8,  bait: 2, base: 12 },
    { id: 'jade-eel',      name: 'Jade Eel',       rarity: 'rare',      shape: 'eel',   pattern: 'stripe', color: '#3fae8a', belly: '#c9f2df', accent: '#166b4e', kg: [0.6, 3.4],   coinsPerKg: 95,  strength: 0.9,  jump: 0.65, depth: 0.7,  bait: 2, base: 7 },
    { id: 'ember-koi',     name: 'Ember Koi',      rarity: 'rare',      shape: 'koi',   pattern: 'patches',color: '#f4ead8', belly: '#fffaf0', accent: '#e4572e', kg: [0.8, 4.2],   coinsPerKg: 130, strength: 0.75, jump: 0.8,  depth: 0.45, bait: 1, base: 6.5 },
    { id: 'violet-ray',    name: 'Violet Ray',     rarity: 'rare',      shape: 'ray',   pattern: 'spots',  color: '#7a5fa8', belly: '#d9cbf2', accent: '#46306e', kg: [1.0, 5.5],   coinsPerKg: 110, strength: 1.0,  jump: 0.25, depth: 0.85, bait: 2, base: 5.5 },
    { id: 'glass-pike',    name: 'Glass Pike',     rarity: 'rare',      shape: 'pike',  pattern: 'spots',  color: '#a8d8d0', belly: '#eefaf6', accent: '#3d7d78', kg: [1.4, 7.5],   coinsPerKg: 105, strength: 1.2,  jump: 0.7,  depth: 0.65, bait: 3, base: 5 },
    { id: 'starlight-sturgeon', name: 'Starlight Sturgeon', rarity: 'legendary', shape: 'pike', pattern: 'glow', color: '#3d4a7a', belly: '#aebbe0', accent: '#ffd76a', kg: [4, 18], coinsPerKg: 150, strength: 1.55, jump: 0.45, depth: 0.95, bait: 3, base: 1.6 },
    { id: 'golden-axolotl', name: 'Golden Axolotl', rarity: 'legendary', shape: 'axolotl', pattern: 'plain', color: '#f2c14e', belly: '#fdeec3', accent: '#d98a1f', kg: [0.3, 1.2], coinsPerKg: 420, strength: 0.55, jump: 0.9, depth: 0.2, bait: 3, base: 1.3 },
    { id: 'old-boot',      name: 'Old Boot',       rarity: 'junk',      shape: 'boot',  pattern: 'plain',  color: '#6e4f33', belly: '#8a6a48', accent: '#3f2c1a', kg: [0.7, 1.1],   coinsPerKg: 2,   strength: 0.3,  jump: 0,    depth: 0.35, bait: 0, base: 4 },
    { id: 'tin-can',       name: 'Tin Can',        rarity: 'junk',      shape: 'can',   pattern: 'stripe', color: '#b9c2c9', belly: '#e6ecef', accent: '#c94f4f', kg: [0.1, 0.25],  coinsPerKg: 6,   strength: 0.2,  jump: 0,    depth: 0.5,  bait: 0, base: 3.5 }
  ];

  var RARITY_ORDER = { junk: 0, common: 1, uncommon: 2, rare: 3, legendary: 4 };
  var RARITY_COLOR = { junk: '#9aa5ad', common: '#bfe3c0', uncommon: '#7fd4ff', rare: '#c9a0ff', legendary: '#ffd76a' };

  function byId(id) {
    for (var i = 0; i < SPECIES.length; i++) if (SPECIES[i].id === id) return SPECIES[i];
    return null;
  }

  // ctx: { depthFrac 0..1, baitTier, weather, lanternTier }
  // Matching depth and bait multiplies a species' draw weight; a bright
  // lantern and rainy weather coax the rare night feeders out.
  function drawWeights(ctx) {
    return SPECIES.map(function (sp) {
      var w = sp.base;
      var depthGap = Math.abs(sp.depth - ctx.depthFrac);
      w *= Math.max(0.12, 1.35 - depthGap * 1.7);
      if (sp.bait === ctx.baitTier) w *= 2.1;
      else if (ctx.baitTier > sp.bait) w *= 1.15;
      else w *= 0.55;
      if (sp.rarity === 'rare' || sp.rarity === 'legendary') {
        w *= 1 + ctx.lanternTier * 0.45;
        if (ctx.weather === 'rain') w *= 1.5;
        if (ctx.weather === 'windy') w *= 0.8;
      }
      if (sp.rarity === 'junk' && ctx.baitTier >= 2) w *= 0.4;
      return { species: sp, weight: w };
    });
  }

  // Roll one catch: species, weight (skewed small, trophies are rare), value.
  function rollCatch(rng, ctx) {
    var picked = rng.weighted(drawWeights(ctx)).species;
    var t = Math.pow(rng.next(), 1.6); // most fish are modest, few are monsters
    var kg = picked.kg[0] + t * (picked.kg[1] - picked.kg[0]);
    kg = Math.round(kg * 100) / 100;
    var trophy = t > 0.92 && picked.rarity !== 'junk';
    var value = Math.max(1, Math.round(kg * picked.coinsPerKg * (trophy ? 1.6 : 1)));
    return { species: picked, kg: kg, value: value, trophy: trophy };
  }

  global.MT = global.MT || {};
  global.MT.SPECIES = SPECIES;
  global.MT.RARITY_ORDER = RARITY_ORDER;
  global.MT.RARITY_COLOR = RARITY_COLOR;
  global.MT.speciesById = byId;
  global.MT.drawWeights = drawWeights;
  global.MT.rollCatch = rollCatch;
})(typeof window !== 'undefined' ? window : globalThis);
