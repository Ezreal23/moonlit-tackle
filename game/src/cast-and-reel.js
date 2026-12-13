// cast-and-reel.js — the rules of one cast, from aim to landed fish.
// One job: pure, testable mechanics. No drawing, no DOM: the boot file feeds
// it input and time, the renderer reads the state it produces.
(function (global) {
  'use strict';

  var HOOK_WINDOW = 0.95;      // seconds the "!" bite stays hookable
  var DANGER_GRACE = 0.85;     // seconds at max tension before the line snaps
  var SLACK_LIMIT = 2.6;       // seconds of slack before the hook slips out
  var LAND_DISTANCE = 2.2;     // metres: close enough to net

  // --- Casting -------------------------------------------------------------
  // angleDeg: aim (18..62). power: 0..1 from the hold-and-release meter.
  // Returns landing distance in metres and depth fraction 0..1.
  function castLanding(angleDeg, power, castMul, weather) {
    var angleBonus = 1 - Math.abs(angleDeg - 42) / 90;   // 42° flies truest
    var metres = (6 + power * 34) * castMul * angleBonus;
    var drift = weather ? weather.drift / 22 : 0;        // wind pushes it long
    metres = Math.max(4, metres + drift * power);
    return { metres: Math.round(metres * 10) / 10, depthFrac: Math.min(1, Math.max(0, (metres - 6) / 38)) };
  }

  // Power meter ping-pongs while held, so timing the release is the skill.
  function chargePower(heldSeconds) {
    var cycle = (heldSeconds * 0.85) % 2;
    return cycle <= 1 ? cycle : 2 - cycle;
  }

  // --- Waiting & the bite ----------------------------------------------------
  // Seconds until a fish commits, scaled by weather and bait quality.
  function biteDelay(rng, weather, baitTier) {
    var base = rng.range(2.2, 6.5);
    return base / (weather.biteMul * (1 + baitTier * 0.22));
  }

  // Pressing during the window hooks; before it scares the fish; after, gone.
  function hookVerdict(secondsSinceBite) {
    if (secondsSinceBite < 0) return 'early';
    if (secondsSinceBite <= HOOK_WINDOW) return 'hooked';
    return 'late';
  }

  // --- The fight -------------------------------------------------------------
  // state: {distance, tension, dangerTime, slackTime, runTime, runDir,
  //         jumpTime, stamina, phase}  input: {reeling}
  // fish: species (strength/jump). gear: {tensionTol, breakAt}. dt seconds.
  function startFight(caught, distanceMetres) {
    return {
      caught: caught,
      distance: distanceMetres,
      tension: 34,
      dangerTime: 0,
      slackTime: 0,
      runTime: 0,          // >0 while the fish is making a run
      restTime: 1.2,       // breathing room before the first run
      jumpTime: 0,         // >0 while airborne
      stamina: 1,          // drains as you gain line; tired fish run less
      outcome: null        // 'landed' | 'snapped' | 'slipped'
    };
  }

  function stepFight(fight, input, gear, dt, rng) {
    if (fight.outcome) return fight;
    var sp = fight.caught.species;
    var strength = sp.strength * (0.55 + fight.stamina * 0.65);

    // Fish behaviour: alternate rests, runs and (for jumpy species) leaps.
    if (fight.jumpTime > 0) fight.jumpTime -= dt;
    if (fight.runTime > 0) {
      fight.runTime -= dt;
      fight.distance += strength * 4.6 * dt;              // it takes line
    } else {
      fight.restTime -= dt;
      if (fight.restTime <= 0) {
        fight.runTime = rng.range(0.7, 1.7) * (0.6 + strength * 0.6);
        fight.restTime = rng.range(1.1, 2.4) / (0.5 + fight.stamina);
        if (rng.chance(sp.jump * 0.75)) fight.jumpTime = 0.85;
      }
    }

    if (input.reeling) {
      var gain = (5.2 / (0.7 + strength)) * dt;
      fight.distance -= gain;
      fight.stamina = Math.max(0, fight.stamina - dt * 0.055);
      fight.slackTime = 0;
      // Tension chases a load target: reeling against a run or a leap is
      // how lines die, and a better rod absorbs more of that load.
      var load = 30 + strength * 36;
      if (fight.runTime > 0) load += 58 * strength;
      if (fight.jumpTime > 0) load += 32;
      var target = load / gear.tensionTol;
      fight.tension += (target - fight.tension) * Math.min(1, dt * 2.1);
    } else {
      fight.tension -= 58 * dt;                            // ease off, breathe
      // Slack builds fastest at rest, slower while the fish runs (the run
      // itself keeps some pressure on the hook) — but idling always loses.
      fight.slackTime += dt * (fight.runTime > 0 ? 0.35 : 1);
      fight.stamina = Math.min(1, fight.stamina + dt * 0.02);
    }
    fight.tension = Math.max(0, Math.min(gear.breakAt + 30, fight.tension));
    fight.distance = Math.max(0, fight.distance);

    // Failure & success, in the order a fisher feels them.
    if (fight.tension >= gear.breakAt) {
      fight.dangerTime += dt;
      if (fight.dangerTime >= DANGER_GRACE) fight.outcome = 'snapped';
    } else {
      fight.dangerTime = Math.max(0, fight.dangerTime - dt * 2);
    }
    if (!fight.outcome && fight.slackTime >= SLACK_LIMIT) fight.outcome = 'slipped';
    if (!fight.outcome && fight.distance <= LAND_DISTANCE) fight.outcome = 'landed';
    return fight;
  }

  global.MT = global.MT || {};
  global.MT.HOOK_WINDOW = HOOK_WINDOW;
  global.MT.DANGER_GRACE = DANGER_GRACE;
  global.MT.SLACK_LIMIT = SLACK_LIMIT;
  global.MT.castLanding = castLanding;
  global.MT.chargePower = chargePower;
  global.MT.biteDelay = biteDelay;
  global.MT.hookVerdict = hookVerdict;
  global.MT.startFight = startFight;
  global.MT.stepFight = stepFight;
})(typeof window !== 'undefined' ? window : globalThis);
