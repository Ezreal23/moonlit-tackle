// tackle-shop.js — the night-market stall at the end of the dock.
// One job: the gear catalogue, what each tier does, and the purchase rule.
// Gear is bought in order (tier 0 is what you start with); bait is a pack.
(function (global) {
  'use strict';

  var CATALOG = {
    rod: {
      label: 'Rod', icon: '🎣',
      tiers: [
        { name: 'Bamboo Rod',      price: 0,   cast: 1.0,  tensionTol: 1.0,  blurb: 'Grandma’s spare. Honest, bendy.' },
        { name: 'Willow Rod',      price: 90,  cast: 1.14, tensionTol: 1.15, blurb: '+14% cast, forgiving tip.' },
        { name: 'Carbon Rod',      price: 240, cast: 1.3,  tensionTol: 1.35, blurb: '+30% cast, steely backbone.' },
        { name: 'Moonweave Rod',   price: 520, cast: 1.48, tensionTol: 1.6,  blurb: 'Reaches the deep dark water.' }
      ]
    },
    line: {
      label: 'Line', icon: '🧵',
      tiers: [
        { name: 'Hemp Line',       price: 0,   breakAt: 100, blurb: 'Snaps if you bully it.' },
        { name: 'Silk Line',       price: 70,  breakAt: 118, blurb: 'Holds 18% more tension.' },
        { name: 'Spider Line',     price: 190, breakAt: 140, blurb: 'Holds 40% more tension.' },
        { name: 'Star-thread Line',price: 430, breakAt: 168, blurb: 'Nearly unbreakable. Nearly.' }
      ]
    },
    bait: {
      label: 'Bait (pack of 5)', icon: '🪱',
      tiers: [
        { name: 'Garden Worms',    price: 0,   tier: 0, blurb: 'Free, endless, ordinary.' },
        { name: 'Glow Grubs',      price: 25,  tier: 1, blurb: 'Lantern tetras & koi love them.' },
        { name: 'Moon Shrimp',     price: 55,  tier: 2, blurb: 'Catfish, eels and rays rise.' },
        { name: 'Star Paste',      price: 120, tier: 3, blurb: 'Legends have smelled this.' }
      ]
    },
    lantern: {
      label: 'Lantern', icon: '🏮',
      tiers: [
        { name: 'Candle Jar',      price: 0,   glow: 0.55, blurb: 'A shy little flame.' },
        { name: 'Paper Lantern',   price: 80,  glow: 0.8,  blurb: 'Warmer light, bolder fish.' },
        { name: 'Brass Lantern',   price: 210, glow: 1.05, blurb: 'Rare fish drift into the glow.' },
        { name: 'Moon Lantern',    price: 460, glow: 1.35, blurb: 'The lake glows back.' }
      ]
    }
  };
  var KINDS = ['rod', 'line', 'bait', 'lantern'];

  function freshGear() {
    return { rod: 0, line: 0, lantern: 0, baitOwned: [Infinity, 0, 0, 0], baitTier: 0 };
  }

  // Derived numbers the rules and renderer read.
  function gearStats(gear) {
    return {
      castMul: CATALOG.rod.tiers[gear.rod].cast,
      tensionTol: CATALOG.rod.tiers[gear.rod].tensionTol,
      breakAt: CATALOG.line.tiers[gear.line].breakAt,
      glow: CATALOG.lantern.tiers[gear.lantern].glow,
      baitTier: gear.baitTier
    };
  }

  // Buy the next tier of `kind`, or a bait pack when kind is 'bait' and
  // `baitTier` names which pack. Returns {ok, reason, spent}. Pure with
  // respect to the passed wallet object {coins, gear}: mutates only on ok.
  function buy(wallet, kind, baitTier) {
    var cat = CATALOG[kind];
    if (!cat) return { ok: false, reason: 'No such stall.' };
    if (kind === 'bait') {
      var pack = cat.tiers[baitTier];
      if (!pack || baitTier === 0) return { ok: false, reason: 'Worms are already free.' };
      if (wallet.coins < pack.price) return { ok: false, reason: 'Not enough coins.' };
      wallet.coins -= pack.price;
      wallet.gear.baitOwned[baitTier] += 5;
      wallet.gear.baitTier = baitTier;
      return { ok: true, spent: pack.price, name: pack.name };
    }
    var next = wallet.gear[kind] + 1;
    if (next >= cat.tiers.length) return { ok: false, reason: 'Already the finest ' + cat.label.toLowerCase() + '.' };
    var item = cat.tiers[next];
    if (wallet.coins < item.price) return { ok: false, reason: 'Not enough coins.' };
    wallet.coins -= item.price;
    wallet.gear[kind] = next;
    return { ok: true, spent: item.price, name: item.name };
  }

  // One cast eats one bait of the selected tier; empty packs fall back to worms.
  function consumeBait(gear) {
    if (gear.baitTier > 0) {
      if (gear.baitOwned[gear.baitTier] > 0) { gear.baitOwned[gear.baitTier]--; return gear.baitTier; }
      gear.baitTier = 0;
    }
    return 0;
  }

  global.MT = global.MT || {};
  global.MT.CATALOG = CATALOG;
  global.MT.SHOP_KINDS = KINDS;
  global.MT.freshGear = freshGear;
  global.MT.gearStats = gearStats;
  global.MT.buyGear = buy;
  global.MT.consumeBait = consumeBait;
})(typeof window !== 'undefined' ? window : globalThis);
