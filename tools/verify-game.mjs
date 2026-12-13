// verify-game.mjs — headless logic tests for Moonlit Tackle.
// Loads the classic-script game modules in a vm (no DOM needed: the logic
// files attach to globalThis), then exercises the real rules end to end.
// Run: node tools/verify-game.mjs   (exit 1 on any failure)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = { console };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ['seeded-rng.js', 'fish-library.js', 'tackle-shop.js', 'day-state.js', 'cast-and-reel.js']) {
  vm.runInContext(readFileSync(join(here, '..', 'game', 'src', file), 'utf8'), sandbox, { filename: file });
}
const MT = sandbox.MT;

let passed = 0, failed = 0;
function check(name, condition, detail = '') {
  if (condition) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${detail}`); }
}
function section(name) { console.log(`\n${name}`); }

// --- Seeded determinism -------------------------------------------------------
section('seeded determinism');
{
  const a = MT.makeRng(42), b = MT.makeRng(42), c = MT.makeRng(43);
  const seqA = Array.from({ length: 8 }, () => a.next());
  const seqB = Array.from({ length: 8 }, () => b.next());
  const seqC = Array.from({ length: 8 }, () => c.next());
  check('same seed, same stream', JSON.stringify(seqA) === JSON.stringify(seqB));
  check('different seed, different stream', JSON.stringify(seqA) !== JSON.stringify(seqC));
  check('stream stays in [0,1)', seqA.every((v) => v >= 0 && v < 1));
  check('text seeds hash stably', MT.seedFromString('moon') === MT.seedFromString('moon'));
  check('numeric seeds pass through', MT.seedFromString('7') === 7);
  const ctx = { depthFrac: 0.6, baitTier: 1, weather: 'rain', lanternTier: 1 };
  const roll = () => { const r = MT.makeRng(99); return Array.from({ length: 20 }, () => MT.rollCatch(r, ctx).species.id).join(','); };
  check('same seed, same twenty catches', roll() === roll());
}

// --- Species table sanity -------------------------------------------------------
section('species table');
{
  const fish = MT.SPECIES.filter((s) => s.rarity !== 'junk');
  const junk = MT.SPECIES.filter((s) => s.rarity === 'junk');
  check('at least 10 real species', fish.length >= 10, `got ${fish.length}`);
  check('junk catches exist for humour', junk.length >= 2);
  check('unique ids', new Set(MT.SPECIES.map((s) => s.id)).size === MT.SPECIES.length);
  check('distinct silhouettes', new Set(MT.SPECIES.map((s) => s.shape)).size >= 8);
  check('weight ranges ordered', MT.SPECIES.every((s) => s.kg[0] > 0 && s.kg[1] > s.kg[0]));
  check('behaviour fields sane', MT.SPECIES.every((s) => s.strength > 0 && s.jump >= 0 && s.jump <= 1));
  check('every rarity tier present',
    ['common', 'uncommon', 'rare', 'legendary'].every((r) => fish.some((s) => s.rarity === r)));
  // Deep water + star paste + rain + bright lantern must favour legends
  // over shallow worms on a calm night.
  const legendShare = (ctx) => {
    const w = MT.drawWeights(ctx);
    const total = w.reduce((sum, e) => sum + e.weight, 0);
    return w.filter((e) => e.species.rarity === 'legendary')
      .reduce((sum, e) => sum + e.weight, 0) / total;
  };
  const shallow = legendShare({ depthFrac: 0.05, baitTier: 0, weather: 'calm', lanternTier: 0 });
  const deep = legendShare({ depthFrac: 0.95, baitTier: 3, weather: 'rain', lanternTier: 3 });
  check('gear/depth/weather move the odds', deep > shallow * 3, `${shallow} -> ${deep}`);
}

// --- Casting & the hook window --------------------------------------------------
section('cast and hook rules');
{
  const calm = MT.weatherById('calm'), windy = MT.weatherById('windy');
  const soft = MT.castLanding(42, 0.2, 1, calm);
  const hard = MT.castLanding(42, 1, 1, calm);
  check('more power casts farther', hard.metres > soft.metres);
  check('better rod casts farther', MT.castLanding(42, 0.8, 1.48, calm).metres > MT.castLanding(42, 0.8, 1, calm).metres);
  check('wind drifts the cast long', MT.castLanding(42, 0.8, 1, windy).metres > MT.castLanding(42, 0.8, 1, calm).metres);
  check('depth fraction bounded', hard.depthFrac <= 1 && soft.depthFrac >= 0);
  check('power meter ping-pongs', MT.chargePower(0) === 0 && MT.chargePower(2.35) < 0.05 && MT.chargePower(1.18) > 0.95);
  check('early press scares', MT.hookVerdict(-0.1) === 'early');
  check('press inside window hooks', MT.hookVerdict(0) === 'hooked' && MT.hookVerdict(MT.HOOK_WINDOW) === 'hooked');
  check('late press misses', MT.hookVerdict(MT.HOOK_WINDOW + 0.01) === 'late');
  const rng = MT.makeRng(5);
  const rainBites = Array.from({ length: 40 }, () => MT.biteDelay(rng, MT.weatherById('rain'), 3));
  const calmBites = Array.from({ length: 40 }, () => MT.biteDelay(rng, calm, 0));
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  check('rain + good bait bites sooner', avg(rainBites) < avg(calmBites));
}

// --- Fight rules: tension break, slack slip, landing ------------------------------
section('fight rules');
{
  const gear = { tensionTol: 1, breakAt: 100 };
  const pike = { species: MT.speciesById('glass-pike'), kg: 5, value: 500 };
  const minnow = { species: MT.speciesById('pond-minnow'), kg: 0.3, value: 8 };

  // Holding reel forever against a strong fish must snap the line.
  {
    const rng = MT.makeRng(11);
    const fight = MT.startFight(pike, 30);
    for (let t = 0; t < 30 && !fight.outcome; t += 1 / 60) {
      MT.stepFight(fight, { reeling: true }, gear, 1 / 60, rng);
    }
    check('bullying a strong fish snaps the line', fight.outcome === 'snapped', `got ${fight.outcome}`);
  }
  // Never reeling must slip the hook (or the fish simply never lands).
  {
    const rng = MT.makeRng(12);
    const fight = MT.startFight(minnow, 18);
    for (let t = 0; t < 30 && !fight.outcome; t += 1 / 60) {
      MT.stepFight(fight, { reeling: false }, gear, 1 / 60, rng);
    }
    check('total slack slips the hook', fight.outcome === 'slipped', `got ${fight.outcome}`);
  }
  // A sensible fisher (reel when tension is safe, ease off in danger)
  // lands a modest fish.
  {
    const rng = MT.makeRng(13);
    const fight = MT.startFight(minnow, 16);
    for (let t = 0; t < 90 && !fight.outcome; t += 1 / 60) {
      MT.stepFight(fight, { reeling: fight.tension < 68 }, gear, 1 / 60, rng);
    }
    check('patient reeling lands the fish', fight.outcome === 'landed', `got ${fight.outcome} at ${fight.distance}m`);
  }
  // Better line survives tension that snaps hemp.
  {
    const rngA = MT.makeRng(14), rngB = MT.makeRng(14);
    const weak = MT.startFight(pike, 26), strong = MT.startFight(pike, 26);
    for (let t = 0; t < 30 && (!weak.outcome || !strong.outcome); t += 1 / 60) {
      MT.stepFight(weak, { reeling: true }, { tensionTol: 1, breakAt: 100 }, 1 / 60, rngA);
      MT.stepFight(strong, { reeling: true }, { tensionTol: 1.6, breakAt: 168 }, 1 / 60, rngB);
    }
    check('star-thread holds where hemp snaps',
      weak.outcome === 'snapped' && strong.outcome !== 'snapped',
      `weak=${weak.outcome} strong=${strong.outcome}`);
  }
}

// --- Catch value, log accounting, day worth ---------------------------------------
section('catch accounting');
{
  const rng = MT.makeRng(21);
  const ledger = MT.createLedger(rng);
  const startCoins = ledger.coins;
  let expected = 0;
  for (let i = 0; i < 6; i++) {
    const caught = MT.rollCatch(rng, { depthFrac: 0.5, baitTier: 1, weather: 'calm', lanternTier: 0 });
    check(`catch ${i} value positive`, caught.value >= 1 && caught.kg >= caught.species.kg[0] - 0.01);
    MT.recordCatch(ledger, caught);
    expected += caught.value;
  }
  const worth = MT.dayWorth(ledger);
  check('coins = start + sold catches', ledger.coins === startCoins + expected);
  check('day worth matches log', worth.todayCoins === expected && worth.todayCatches === 6);
  check('log newest-first, complete', ledger.log.length === 6 && ledger.totalCatches === 6);
  const counted = Object.values(ledger.collection).reduce((sum, s) => sum + s.count, 0);
  check('collection counts sum to catches', counted === 6);
  check('best catch tracked', ledger.bestCatch && ledger.bestCatch.value === Math.max(...ledger.log.map((e) => e.value)));
  const summary = MT.endDay(ledger);
  check('end of day summarises and resets',
    summary.todayCoins === expected && ledger.day === 2 &&
    ledger.castsLeft === MT.CASTS_PER_DAY && ledger.dayEarned === 0);
  check('tomorrow has weather', ['calm', 'windy', 'rain'].includes(ledger.weather));
}

// --- Shop purchases -----------------------------------------------------------------
section('tackle shop');
{
  const wallet = { coins: 1000, gear: MT.freshGear() };
  const before = MT.gearStats(wallet.gear);
  const rod = MT.buyGear(wallet, 'rod');
  check('rod upgrade buys next tier', rod.ok && wallet.gear.rod === 1 && wallet.coins === 1000 - rod.spent);
  check('rod upgrade improves stats', MT.gearStats(wallet.gear).castMul > before.castMul);
  const bait = MT.buyGear(wallet, 'bait', 2);
  check('bait pack adds five and selects', bait.ok && wallet.gear.baitOwned[2] === 5 && wallet.gear.baitTier === 2);
  check('cast consumes selected bait', MT.consumeBait(wallet.gear) === 2 && wallet.gear.baitOwned[2] === 4);
  wallet.gear.baitOwned[2] = 0;
  check('empty pack falls back to worms', MT.consumeBait(wallet.gear) === 0 && wallet.gear.baitTier === 0);
  const broke = { coins: 10, gear: MT.freshGear() };
  const refused = MT.buyGear(broke, 'lantern');
  check('cannot overspend', !refused.ok && broke.coins === 10 && broke.gear.lantern === 0);
  const maxed = { coins: 99999, gear: MT.freshGear() };
  maxed.gear.line = MT.CATALOG.line.tiers.length - 1;
  check('finest gear cannot rebuy', !MT.buyGear(maxed, 'line').ok);
  check('prices rise with tier', MT.SHOP_KINDS.every((kind) =>
    MT.CATALOG[kind].tiers.every((tier, i, tiers) => i === 0 || tier.price > tiers[i - 1].price)));
}

// --- Simulated full day ---------------------------------------------------------------
section('simulated full day');
{
  const rng = MT.makeRng(20261213);
  const ledger = MT.createLedger(rng);
  let landed = 0, escaped = 0;
  for (let cast = 0; cast < MT.CASTS_PER_DAY; cast++) {
    const stats = MT.gearStats(ledger.gear);
    const weather = MT.weatherById(ledger.weather);
    const baitTier = MT.consumeBait(ledger.gear);
    const landing = MT.castLanding(42, 0.45 + rng.next() * 0.55, stats.castMul, weather);
    ledger.castsLeft--;
    const caught = MT.rollCatch(rng, {
      depthFrac: landing.depthFrac, baitTier,
      weather: ledger.weather, lanternTier: ledger.gear.lantern
    });
    const fight = MT.startFight(caught, landing.metres);
    for (let t = 0; t < 120 && !fight.outcome; t += 1 / 60) {
      // A decent fisher: reel under 70% of break tension, ease off above.
      MT.stepFight(fight, { reeling: fight.tension < stats.breakAt * 0.7 }, stats, 1 / 60, rng);
    }
    if (fight.outcome === 'landed') { MT.recordCatch(ledger, caught); landed++; }
    else escaped++;
    // Spend earnings like a player would.
    if (ledger.coins >= 90 && ledger.gear.rod === 0) MT.buyGear(ledger, 'rod');
  }
  const summary = MT.endDay(ledger);
  console.log(`  day 1: landed ${landed}, escaped ${escaped}, worth ${summary.todayCoins} coins, pocket ${summary.coinsInPocket}`);
  check('every cast resolved', landed + escaped === MT.CASTS_PER_DAY);
  check('a decent fisher lands most fish', landed >= 7, `landed ${landed}`);
  check('the day was worth something', summary.todayCoins > 0);
  check('no NaN crept into the ledger',
    [ledger.coins, ledger.totalEarned, ledger.totalCatches].every(Number.isFinite));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
