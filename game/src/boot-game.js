// boot-game.js — wires input, time and phases together.
// One job: run the state machine (aim → charge → fly → wait → bite → fight
// → catch, with shop/log/day-end overlays) and feed state to the renderer.
(function (global) {
  'use strict';
  var MT = global.MT;
  var params = new URLSearchParams(global.location.search);
  var seed = MT.seedFromString(params.get('seed'));
  var shot = params.get('shot');

  var canvas = document.getElementById('lake');
  var ctx = canvas.getContext('2d');

  var rng, st;
  function newGame() {
    rng = MT.makeRng(seed);
    st = {
      ledger: MT.createLedger(rng),
      phase: 'aim', returnPhase: 'aim', phaseTime: 0, time: 0,
      aimAngle: 42, aimX: 820, power: 0, chargeStart: 0,
      rodBend: 0.08, rodLift: 0.25, glow: 0.55,
      lineTo: null, showBobber: false, bobberDip: 0,
      shadows: [], particles: [], rings: [],
      cast: null, pendingCatch: null, biteIn: 0, nibbleAt: [],
      fight: null, fightFish: null, catchCard: null,
      message: '', messageUntil: 0, shopMessage: '', daySummary: null,
      shot: shot, frozen: false
    };
    syncGlow();
  }
  function syncGlow() { st.glow = MT.gearStats(st.ledger.gear).glow; }
  function say(msg, seconds) { st.message = msg; st.messageUntil = st.time + (seconds || 2.4); }
  function setPhase(phase) { st.phase = phase; st.phaseTime = 0; }

  // Tiny synth blips (created on first user gesture; silent in screenshots).
  var audioCtx = null;
  function blip(freq, dur, type) {
    try {
      if (!audioCtx) audioCtx = new (global.AudioContext || global.webkitAudioContext)();
      var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type || 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sound is decoration, never a blocker */ }
  }

  function splash(x, y, count, color) {
    for (var i = 0; i < count; i++) {
      st.particles.push({
        x: x + rng.range(-8, 8), y: y,
        vx: rng.range(-70, 70), vy: rng.range(-190, -60),
        r: rng.range(1.8, 4.2), life: rng.range(0.5, 1), color: color || '#dff2ff'
      });
    }
    st.rings.push({ x: x, y: y + 6, r: 8, life: 1 });
  }

  function bobberPos() {
    var d = st.cast ? st.cast.depthFrac : 0.5;
    return { x: 470 + d * 600, y: 566 - d * 158 };
  }

  function releaseCast() {
    var stats = MT.gearStats(st.ledger.gear);
    var weather = MT.weatherById(st.ledger.weather);
    var baitTier = MT.consumeBait(st.ledger.gear);
    st.cast = MT.castLanding(st.aimAngle, st.power, stats.castMul, weather);
    st.cast.baitTier = baitTier;
    st.ledger.castsLeft--;
    st.flyFrom = { x: 400, y: 330 };
    st.flyTo = bobberPos();
    setPhase('flying');
    blip(520, 0.16, 'triangle');
  }

  function landBobber() {
    var pos = bobberPos();
    st.lineTo = pos; st.showBobber = true;
    splash(pos.x, pos.y, 26);
    var weather = MT.weatherById(st.ledger.weather);
    st.biteIn = MT.biteDelay(rng, weather, st.cast.baitTier);
    st.nibbleAt = [st.biteIn * 0.45, st.biteIn * 0.75];
    // Curious shadows drift in from both sides.
    st.shadows = [];
    for (var i = 0; i < 3; i++) {
      var sp = rng.weighted(MT.drawWeights({
        depthFrac: st.cast.depthFrac, baitTier: st.cast.baitTier,
        weather: st.ledger.weather, lanternTier: st.ledger.gear.lantern
      })).species;
      st.shadows.push({
        species: sp, size: rng.range(44, 72),
        x: pos.x + (i % 2 ? 1 : -1) * rng.range(180, 340),
        y: pos.y + rng.range(34, 84), dir: i % 2 ? -1 : 1, speed: rng.range(16, 34)
      });
    }
    setPhase('waiting');
    blip(240, 0.2, 'sine');
  }

  function startBite() {
    st.pendingCatch = MT.rollCatch(rng, {
      depthFrac: st.cast.depthFrac, baitTier: st.cast.baitTier,
      weather: st.ledger.weather, lanternTier: st.ledger.gear.lantern
    });
    splash(st.lineTo.x, st.lineTo.y, 18, '#ffe9b0');
    setPhase('bite');
    blip(880, 0.14, 'square');
  }

  function hookFish() {
    st.fight = MT.startFight(st.pendingCatch, st.cast.metres);
    st.showBobber = false;
    setPhase('fight');
    say('Hooked a ' + st.pendingCatch.species.name + '! 🎣', 1.8);
    blip(660, 0.18, 'triangle');
  }

  function endCast(message) {
    st.fight = null; st.fightFish = null; st.lineTo = null;
    st.showBobber = false; st.shadows = []; st.rodBend = 0.08;
    say(message, 2.6);
    setPhase('message');
  }

  function landFish() {
    var caught = st.fight.caught;
    MT.recordCatch(st.ledger, caught);
    st.catchCard = caught;
    splash(392, 500, 34, '#ffe9b0');
    st.fight = null; st.fightFish = null; st.lineTo = null;
    st.showBobber = false; st.shadows = []; st.rodBend = 0.2;
    setPhase('catch');
    blip(784, 0.22, 'triangle');
    setTimeout(function () { blip(1046, 0.3, 'triangle'); }, 140);
  }

  function afterCast() {
    if (st.ledger.castsLeft <= 0) {
      st.daySummary = MT.endDay(st.ledger);
      setPhase('dayend');
    } else {
      setPhase('aim');
    }
  }

  // ---- Input -----------------------------------------------------------------
  var spaceHeld = false;
  function pressAction() {
    if (st.frozen) return;
    if (st.phase === 'aim') {
      st.chargeStart = st.time;
      setPhase('charging');
    } else if (st.phase === 'waiting') {
      endCast('Too early — you scared it off! 🐟💨');
      blip(180, 0.25, 'sawtooth');
    } else if (st.phase === 'bite') {
      if (MT.hookVerdict(st.phaseTime) === 'hooked') hookFish();
    } else if (st.phase === 'catch' || st.phase === 'message') {
      if (st.phase === 'catch') afterCast();
    } else if (st.phase === 'dayend') {
      say('Day ' + st.ledger.day + ': ' + MT.weatherById(st.ledger.weather).label + ' skies. Tight lines!', 3);
      setPhase('aim');
    }
  }
  function releaseAction() {
    if (st.frozen) return;
    if (st.phase === 'charging') releaseCast();
  }

  global.addEventListener('keydown', function (ev) {
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (!ev.repeat) { spaceHeld = true; pressAction(); }
    } else if (ev.code === 'ArrowLeft' || ev.code === 'ArrowDown') {
      st.aimAngle = Math.max(18, st.aimAngle - 3);
    } else if (ev.code === 'ArrowRight' || ev.code === 'ArrowUp') {
      st.aimAngle = Math.min(62, st.aimAngle + 3);
    } else if (ev.code === 'KeyS') {
      toggleOverlay('shop');
    } else if (ev.code === 'KeyL') {
      toggleOverlay('log');
    } else if (ev.code === 'KeyB') {
      cycleBait();
    } else if (ev.code === 'KeyR') {
      newGame(); say('A fresh evening on the dock. 🌙', 2.4);
    } else if (ev.code === 'Escape') {
      if (st.phase === 'shop' || st.phase === 'log') setPhase(st.returnPhase);
    } else if (ev.code === 'Enter') {
      pressAction();
    }
    updateAim();
  });
  global.addEventListener('keyup', function (ev) {
    if (ev.code === 'Space') { spaceHeld = false; releaseAction(); }
  });

  function toggleOverlay(name) {
    if (st.phase === name) { setPhase(st.returnPhase); return; }
    if (st.phase === 'shop' || st.phase === 'log') { setPhase(name); return; }
    if (st.phase === 'aim' || st.phase === 'catch' || st.phase === 'dayend') {
      st.returnPhase = st.phase;
      st.shopMessage = '';
      setPhase(name);
    }
  }
  function cycleBait() {
    var gear = st.ledger.gear;
    for (var step = 1; step <= 4; step++) {
      var next = (gear.baitTier + step) % 4;
      if (next === 0 || gear.baitOwned[next] > 0) {
        gear.baitTier = next;
        say('Bait: ' + MT.CATALOG.bait.tiers[next].name, 1.6);
        return;
      }
    }
  }
  function updateAim() {
    st.aimX = 560 + (st.aimAngle - 18) / 44 * 470;
    st.rodLift = 0.12 + (st.aimAngle - 18) / 44 * 0.5;
  }

  function canvasPos(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * MT.VIEW.W,
      y: (ev.clientY - rect.top) / rect.height * MT.VIEW.H
    };
  }
  canvas.addEventListener('pointermove', function (ev) {
    if (st.phase !== 'aim') return;
    var p = canvasPos(ev);
    st.aimAngle = Math.max(18, Math.min(62, 18 + (p.x - 430) / 640 * 44));
    updateAim();
  });
  canvas.addEventListener('pointerdown', function (ev) {
    var p = canvasPos(ev);
    if (st.phase === 'shop') {
      var buttons = MT.shopButtons(st);
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          var result = MT.buyGear(st.ledger, b.kind, b.baitTier);
          st.shopMessage = result.ok
            ? 'Bought ' + result.name + ' for ' + result.spent + ' 🪙 — happy fishing!'
            : result.reason;
          syncGlow();
          blip(result.ok ? 990 : 200, 0.16, 'triangle');
          return;
        }
      }
      return;
    }
    spaceHeld = true;
    pressAction();
  });
  global.addEventListener('pointerup', function () {
    if (spaceHeld && st.phase === 'charging') releaseAction();
    spaceHeld = false;
  });

  // ---- Simulation --------------------------------------------------------------
  function update(dt) {
    st.time += dt;
    st.phaseTime += dt;
    if (st.time > st.messageUntil) st.message = '';
    st.particles = st.particles.filter(function (pt) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 520 * dt; pt.life -= dt * 1.4;
      return pt.life > 0;
    });
    st.rings = st.rings.filter(function (ring) {
      ring.r += 46 * dt; ring.life -= dt * 1.1;
      return ring.life > 0;
    });

    if (st.phase === 'charging') {
      st.power = MT.chargePower(st.time - st.chargeStart);
      st.rodBend = 0.15 + st.power * 0.55;
      st.rodLift = 0.55 - st.power * 0.3;
    } else if (st.phase === 'flying') {
      var t = Math.min(1, st.phaseTime / 0.85);
      var x = st.flyFrom.x + (st.flyTo.x - st.flyFrom.x) * t;
      var y = st.flyFrom.y + (st.flyTo.y - st.flyFrom.y) * t - Math.sin(t * Math.PI) * 190;
      st.lineTo = { x: x, y: y };
      st.showBobber = true;
      st.rodBend = Math.max(0.08, st.rodBend - dt * 1.6);
      if (t >= 1) landBobber();
    } else if (st.phase === 'waiting' || st.phase === 'bite') {
      st.rodBend = 0.14; st.rodLift = 0.3;
      var pos = bobberPos();
      st.bobberDip = 0;
      if (st.phase === 'waiting') {
        st.nibbleAt.forEach(function (at) {
          if (Math.abs(st.phaseTime - at) < 0.16) st.bobberDip = 7;
        });
        st.shadows.forEach(function (sh) {
          var targetX = pos.x + sh.dir * -46;
          sh.x += Math.sign(targetX - sh.x) * sh.speed * dt;
          sh.y += Math.sin(st.time * 1.7 + sh.size) * 6 * dt;
          sh.dir = targetX >= sh.x ? 1 : -1;
        });
        if (st.phaseTime >= st.biteIn) startBite();
      } else {
        st.bobberDip = 13;
        if (st.phaseTime > MT.HOOK_WINDOW) {
          endCast('Too late — it spat the hook and vanished. 🌊');
          blip(170, 0.3, 'sawtooth');
        }
      }
    } else if (st.phase === 'fight') {
      var gear = MT.gearStats(st.ledger.gear);
      MT.stepFight(st.fight, { reeling: spaceHeld }, gear, dt, rng);
      var f = st.fight;
      var fishX = Math.min(1086, 408 + f.distance * 15.5);
      var baseY = 540 - Math.min(1, f.distance / 44) * 120;
      var jumpArc = f.jumpTime > 0 ? Math.sin((0.85 - f.jumpTime) / 0.85 * Math.PI) : 0;
      var fishY = baseY - jumpArc * 168;
      var size = Math.min(112, 46 + f.caught.kg * 6.5);
      st.fightFish = {
        species: f.caught.species, x: fishX, y: fishY, size: size,
        flip: true, angle: jumpArc > 0 ? -0.55 + (0.85 - f.jumpTime) * 1.15 : Math.sin(st.time * 6) * 0.09
      };
      st.lineTo = { x: fishX - size * 0.95, y: fishY - 4 };
      st.rodBend = 0.3 + Math.min(0.68, f.tension / gear.breakAt * 0.75);
      st.rodLift = 0.42;
      if (f.jumpTime > 0 && rng.chance(dt * 9)) splash(fishX, baseY + 16, 7);
      if (f.runTime > 0 && rng.chance(dt * 6)) splash(fishX, baseY + 10, 4);
      if (f.outcome === 'landed') landFish();
      else if (f.outcome === 'snapped') { endCast('💥 SNAP! The line broke — ease off in the red zone.'); blip(120, 0.4, 'sawtooth'); }
      else if (f.outcome === 'slipped') { endCast('It slipped the hook in the slack… reel steadier.'); blip(170, 0.3, 'sawtooth'); }
    } else if (st.phase === 'message') {
      if (st.phaseTime > 2.2) afterCast();
    } else if (st.phase === 'aim') {
      st.rodBend = 0.08;
      updateAim();
    }
  }

  // ---- Deterministic screenshot scenes ------------------------------------------
  function presetLedger() {
    var L = st.ledger;
    L.day = 2; L.coins = 386; L.castsLeft = 8; L.weather = 'calm';
    L.gear.rod = 1; L.gear.line = 1; L.gear.lantern = 1;
    L.gear.baitOwned = [Infinity, 4, 5, 0]; L.gear.baitTier = 2;
    var catches = [
      ['ember-koi', 2.84, 369, true], ['moon-carp', 3.41, 150, false],
      ['reed-perch', 1.12, 38, false], ['lantern-tetra', 0.42, 50, false],
      ['dusk-bream', 1.95, 59, false], ['pond-minnow', 0.31, 8, false],
      ['old-boot', 0.9, 2, false]
    ];
    catches.slice().reverse().forEach(function (c) {
      MT.recordCatch(L, { species: MT.speciesById(c[0]), kg: c[1], value: c[2], trophy: c[3] });
    });
    L.coins = 386;              // after some shopping, for a believable purse
    L.dayEarned = 214; L.dayCatches = 4;
    syncGlow();
    return L;
  }

  function setupShot(name) {
    st.frozen = true;
    st.time = 12.4;
    var L = presetLedger();
    if (name === 'cover') {
      st.phase = 'waiting';
      st.cast = { metres: 24.5, depthFrac: 0.52, baitTier: 2 };
      st.lineTo = bobberPos(); st.showBobber = true;
      st.rodBend = 0.16; st.rodLift = 0.3;
      st.shadows = [
        { species: MT.speciesById('moon-carp'), size: 76, x: st.lineTo.x - 96, y: st.lineTo.y + 52, dir: 1 },
        { species: MT.speciesById('lantern-tetra'), size: 46, x: st.lineTo.x + 150, y: st.lineTo.y + 76, dir: -1 },
        { species: MT.speciesById('reed-perch'), size: 58, x: 560, y: 612, dir: 1 }
      ];
      st.message = 'Hold SPACE, release to cast…';
      st.messageUntil = 999;
    } else if (name === 'fight') {
      st.phase = 'fight';
      var caught = { species: MT.speciesById('glass-pike'), kg: 5.6, value: 588, trophy: false };
      st.fight = MT.startFight(caught, 14.5);
      st.fight.tension = 104;               // deep in the danger zone
      st.fight.runTime = 0.9; st.fight.jumpTime = 0.42;
      st.fightFish = { species: caught.species, x: 806, y: 372, size: 104, flip: true, angle: -0.42 };
      st.lineTo = { x: 714, y: 400 };
      st.rodBend = 0.88; st.rodLift = 0.42;
      st.shadows = [{ species: MT.speciesById('dusk-bream'), size: 60, x: 560, y: 618, dir: 1 }];
      for (var i = 0; i < 26; i++) {
        st.particles.push({
          x: 770 + (i % 9) * 10, y: 492 - (i % 5) * 13, vx: 0, vy: 0,
          r: 2 + (i % 3), life: 0.95, color: '#dff2ff'
        });
      }
      st.rings = [
        { x: 806, y: 502, r: 44, life: 0.85 },
        { x: 806, y: 502, r: 78, life: 0.55 }
      ];
      st.message = 'A Glass Pike leaps — ease off or lose it!';
      st.messageUntil = 999;
    } else if (name === 'catch') {
      st.phase = 'catch';
      st.catchCard = { species: MT.speciesById('ember-koi'), kg: 2.84, value: 369, trophy: true };
      st.rodBend = 0.2; st.rodLift = 0.3;
      st.shadows = [{ species: MT.speciesById('pond-minnow'), size: 44, x: 540, y: 626, dir: 1 }];
    } else if (name === 'shop') {
      st.phase = 'shop';
      st.returnPhase = 'aim';
      st.shopMessage = 'Click a green button to buy · S or ESC to close';
    }
    MT.render(ctx, st);
    global.__shotReady = true;
  }

  newGame();
  updateAim();
  if (shot) {
    document.body.classList.add('shot');
    setupShot(shot);
  } else {
    say('Evening, fisher. Hold SPACE, release to cast. 🎣', 3.4);
    var last = performance.now();
    var frame = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      MT.render(ctx, st);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
})(window);
