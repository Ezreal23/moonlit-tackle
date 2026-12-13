// day-state.js — one fisher's ledger across many moonlit days.
// One job: coins, casts, the catch log, the collection, weather and the
// end-of-day reckoning ("what the day was worth").
(function (global) {
  'use strict';

  var CASTS_PER_DAY = 12;
  var WEATHERS = [
    { id: 'calm',  label: 'Calm',  icon: '🌙', biteMul: 1.0,  drift: 0,    blurb: 'Glass water. Patient fish.' },
    { id: 'windy', label: 'Windy', icon: '💨', biteMul: 0.8,  drift: 46,   blurb: 'Casts drift downwind; bites are shy.' },
    { id: 'rain',  label: 'Rain',  icon: '🌧', biteMul: 1.35, drift: 10,   blurb: 'Rain rings the lake; rare fish feed.' }
  ];

  function weatherById(id) {
    for (var i = 0; i < WEATHERS.length; i++) if (WEATHERS[i].id === id) return WEATHERS[i];
    return WEATHERS[0];
  }

  function createLedger(rng) {
    return {
      day: 1,
      coins: 40,               // seed money from yesterday's market stall
      castsLeft: CASTS_PER_DAY,
      weather: 'calm',
      gear: global.MT.freshGear(),
      log: [],                 // every catch, newest first: {speciesId,name,kg,value,rarity,day,trophy}
      collection: {},          // speciesId -> {count, bestKg}
      totalCatches: 0,
      totalEarned: 0,
      dayEarned: 0,
      dayCatches: 0,
      bestCatch: null,
      rng: rng
    };
  }

  // Record a landed catch: pays coins, writes the log, updates the collection.
  function recordCatch(ledger, caught) {
    var entry = {
      speciesId: caught.species.id, name: caught.species.name,
      rarity: caught.species.rarity, kg: caught.kg, value: caught.value,
      trophy: !!caught.trophy, day: ledger.day
    };
    ledger.log.unshift(entry);
    ledger.coins += caught.value;
    ledger.totalEarned += caught.value;
    ledger.dayEarned += caught.value;
    ledger.totalCatches++;
    ledger.dayCatches++;
    var slot = ledger.collection[entry.speciesId] || { count: 0, bestKg: 0 };
    slot.count++;
    if (entry.kg > slot.bestKg) slot.bestKg = entry.kg;
    ledger.collection[entry.speciesId] = slot;
    if (!ledger.bestCatch || entry.value > ledger.bestCatch.value) ledger.bestCatch = entry;
    return entry;
  }

  // What today was worth, and the running fortune, for log/shop/summary.
  function dayWorth(ledger) {
    return {
      todayCoins: ledger.dayEarned,
      todayCatches: ledger.dayCatches,
      coinsInPocket: ledger.coins,
      lifetimeEarned: ledger.totalEarned,
      lifetimeCatches: ledger.totalCatches,
      speciesFound: Object.keys(ledger.collection).length
    };
  }

  // Close the day: summarise, then roll tomorrow's weather from the seed.
  function endDay(ledger) {
    var summary = dayWorth(ledger);
    summary.day = ledger.day;
    summary.weather = ledger.weather;
    summary.bestCatch = ledger.bestCatch;
    ledger.day++;
    ledger.castsLeft = CASTS_PER_DAY;
    ledger.dayEarned = 0;
    ledger.dayCatches = 0;
    ledger.weather = ledger.rng.weighted([
      { id: 'calm', weight: 5 }, { id: 'windy', weight: 3 }, { id: 'rain', weight: 3 }
    ]).id;
    return summary;
  }

  global.MT = global.MT || {};
  global.MT.CASTS_PER_DAY = CASTS_PER_DAY;
  global.MT.WEATHERS = WEATHERS;
  global.MT.weatherById = weatherById;
  global.MT.createLedger = createLedger;
  global.MT.recordCatch = recordCatch;
  global.MT.dayWorth = dayWorth;
  global.MT.endDay = endDay;
})(typeof window !== 'undefined' ? window : globalThis);
