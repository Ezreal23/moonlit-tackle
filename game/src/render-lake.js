// render-lake.js — every pixel of Moonlit Tackle, drawn with canvas paths.
// One job: turn game state into the lantern-lit lake. No rules live here;
// it only reads state (and exports panel layouts so clicks match pixels).
(function (global) {
  'use strict';
  var MT = global.MT;
  var W = 1200, H = 750, WATER_Y = 318, DOCK_Y = 488;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  // Deterministic pseudo-random for stars/ripples (stable between frames).
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  // ---- Fish drawing: one silhouette family per shape field -----------------
  function drawFish(ctx, x, y, size, sp, flip, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((flip ? -1 : 1) * size / 50, size / 50);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    var c = sp.color, b = sp.belly, a = sp.accent;

    if (sp.shape === 'boot') {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-14, -34); ctx.lineTo(8, -34); ctx.lineTo(10, 8);
      ctx.quadraticCurveTo(34, 14, 36, 26); ctx.lineTo(36, 34); ctx.lineTo(-16, 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = a; ctx.fillRect(-18, 30, 56, 9);
      ctx.fillStyle = b; ctx.fillRect(-14, -34, 22, 8);
      ctx.strokeStyle = a; ctx.lineWidth = 3;
      for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-8, -18 + i * 11); ctx.lineTo(6, -12 + i * 11); ctx.stroke(); }
      ctx.restore(); return;
    }
    if (sp.shape === 'can') {
      ctx.fillStyle = c; rr(ctx, -18, -30, 36, 62, 6); ctx.fill();
      ctx.fillStyle = a; ctx.fillRect(-18, -8, 36, 20);
      ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -30, 18, 6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = a; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, -30, 9, 3, 0, 0, 7); ctx.stroke();
      ctx.restore(); return;
    }
    if (sp.shape === 'eel') {
      ctx.strokeStyle = c; ctx.lineWidth = 17; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-52, 6);
      ctx.bezierCurveTo(-30, -20, -8, 20, 14, -6);
      ctx.bezierCurveTo(28, -22, 40, -12, 50, -4);
      ctx.stroke();
      ctx.strokeStyle = b; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-46, 10); ctx.bezierCurveTo(-26, -12, -6, 22, 16, 0); ctx.stroke();
      ctx.fillStyle = '#10202a'; ctx.beginPath(); ctx.arc(44, -8, 3.4, 0, 7); ctx.fill();
      ctx.restore(); return;
    }
    if (sp.shape === 'ray') {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(52, 0); ctx.quadraticCurveTo(6, -38, -38, -16);
      ctx.quadraticCurveTo(-20, 0, -38, 16); ctx.quadraticCurveTo(6, 38, 52, 0);
      ctx.fill();
      ctx.strokeStyle = a; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-36, 0); ctx.quadraticCurveTo(-66, 8, -84, 22); ctx.stroke();
      ctx.fillStyle = b;
      [[8, -12], [22, 4], [-8, 10], [30, -8]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7); ctx.fill();
      });
      ctx.fillStyle = '#10202a'; ctx.beginPath(); ctx.arc(40, -5, 3.2, 0, 7); ctx.fill();
      ctx.restore(); return;
    }
    if (sp.shape === 'axolotl') {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(-4, 2, 40, 19, 0, 0, 7); ctx.fill();       // body
      ctx.beginPath(); ctx.ellipse(34, -2, 19, 16, 0, 0, 7); ctx.fill();      // head
      ctx.strokeStyle = a; ctx.lineWidth = 6; ctx.lineCap = 'round';          // feathery gills
      for (var g = -1; g <= 1; g++) {
        ctx.beginPath(); ctx.moveTo(22, -8 + g * 8);
        ctx.quadraticCurveTo(6, -20 + g * 13, -4, -16 + g * 16); ctx.stroke();
      }
      ctx.fillStyle = c;                                                       // tail fin
      ctx.beginPath(); ctx.moveTo(-40, 2); ctx.lineTo(-68, -14); ctx.lineTo(-64, 16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = a; ctx.lineWidth = 5;                                  // little legs
      [[16, 16], [-18, 16]].forEach(function (p) {
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + 4, p[1] + 13); ctx.stroke();
      });
      ctx.fillStyle = '#10202a'; ctx.beginPath(); ctx.arc(42, -6, 3.4, 0, 7); ctx.fill();
      ctx.strokeStyle = a; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(46, 2, 6, 0.3, 1.9); ctx.stroke();             // smile
      ctx.restore(); return;
    }

    // Fin fish family: slim / round / flat / cat / koi / pike.
    var L = sp.shape === 'pike' ? 62 : sp.shape === 'slim' ? 54 : 46;
    var D = sp.shape === 'flat' ? 40 : sp.shape === 'round' || sp.shape === 'koi' ? 33
          : sp.shape === 'cat' ? 27 : sp.shape === 'pike' ? 17 : 20;
    // Tail
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.moveTo(-L + 8, 0); ctx.lineTo(-L - 24, -D * 0.95);
    ctx.quadraticCurveTo(-L - 12, 0, -L - 24, D * 0.95);
    ctx.closePath(); ctx.fill();
    // Body
    var grad = ctx.createLinearGradient(0, -D, 0, D);
    grad.addColorStop(0, c); grad.addColorStop(0.62, c); grad.addColorStop(1, b);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.quadraticCurveTo(-L * 0.3, -D, L * 0.45, -D * 0.78);
    ctx.quadraticCurveTo(L, -D * 0.3, L, 0);
    ctx.quadraticCurveTo(L, D * 0.34, L * 0.4, D * 0.8);
    ctx.quadraticCurveTo(-L * 0.3, D, -L, 0);
    ctx.fill();
    // Patterns, clipped to the body
    ctx.save(); ctx.clip();
    if (sp.pattern === 'bars') {
      ctx.fillStyle = a; ctx.globalAlpha *= 0.55;
      [-0.45, -0.1, 0.25].forEach(function (f) { ctx.fillRect(L * f, -D, 9, D * 2); });
    } else if (sp.pattern === 'stripe') {
      ctx.fillStyle = a; ctx.globalAlpha *= 0.8;
      ctx.fillRect(-L, -3, L * 2, 6);
    } else if (sp.pattern === 'spots') {
      ctx.fillStyle = a; ctx.globalAlpha *= 0.6;
      for (var s = 0; s < 9; s++) {
        ctx.beginPath();
        ctx.arc(-L + hash(s * 3 + L) * L * 1.7, -D * 0.6 + hash(s * 7) * D * 1.1, 3.6, 0, 7);
        ctx.fill();
      }
    } else if (sp.pattern === 'patches') {
      ctx.fillStyle = a; ctx.globalAlpha *= 0.9;
      [[-18, -10, 17], [14, 8, 14], [30, -12, 11], [-38, 9, 12]].forEach(function (p) {
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2], p[2] * 0.66, 0.5, 0, 7); ctx.fill();
      });
    } else if (sp.pattern === 'scales') {
      ctx.strokeStyle = a; ctx.lineWidth = 2; ctx.globalAlpha *= 0.5;
      for (var rI = 0; rI < 3; rI++) for (var cI = 0; cI < 5; cI++) {
        ctx.beginPath();
        ctx.arc(-L * 0.6 + cI * 17 + (rI % 2) * 8, -D * 0.45 + rI * D * 0.45, 9, 0.2, 2.9);
        ctx.stroke();
      }
    } else if (sp.pattern === 'glow') {
      ctx.fillStyle = a;
      for (var d = 0; d < 6; d++) {
        ctx.beginPath(); ctx.arc(-L * 0.7 + d * L * 0.26, 2, 3.4, 0, 7); ctx.fill();
      }
      var glow = ctx.createRadialGradient(0, 0, 4, 0, 0, L);
      glow.addColorStop(0, 'rgba(255,215,106,0.35)'); glow.addColorStop(1, 'rgba(255,215,106,0)');
      ctx.fillStyle = glow; ctx.fillRect(-L, -D, L * 2, D * 2);
    }
    ctx.restore();
    // Dorsal + pectoral fins
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.moveTo(-8, -D * 0.82); ctx.quadraticCurveTo(8, -D * 1.45, 24, -D * 0.7);
    ctx.quadraticCurveTo(6, -D * 0.6, -8, -D * 0.82); ctx.fill();
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.moveTo(16, D * 0.25); ctx.quadraticCurveTo(2, D * 1.05, -12, D * 0.8);
    ctx.quadraticCurveTo(2, D * 0.45, 16, D * 0.25); ctx.fill();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    // Gill + eye + mouth
    ctx.strokeStyle = a; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(L * 0.52, 0, D * 0.62, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.72, -D * 0.28, 5.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#10202a'; ctx.beginPath(); ctx.arc(L * 0.74, -D * 0.28, 3, 0, 7); ctx.fill();
    ctx.strokeStyle = a; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(L * 0.94, D * 0.14, 5, 2.6, 4.4); ctx.stroke();
    if (sp.shape === 'cat') {  // whiskers
      ctx.strokeStyle = b; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      [[-16, -4], [-18, 4], [-14, 12]].forEach(function (o) {
        ctx.beginPath(); ctx.moveTo(L * 0.9, D * 0.1);
        ctx.quadraticCurveTo(L + 16, o[0] * 0.4, L + 30, o[0] + o[1]); ctx.stroke();
      });
    }
    ctx.restore();
  }

  // ---- Scene pieces ----------------------------------------------------------
  function drawSky(ctx, st) {
    var g = ctx.createLinearGradient(0, 0, 0, WATER_Y + 40);
    g.addColorStop(0, '#070d24'); g.addColorStop(0.55, '#1d2a52');
    g.addColorStop(0.85, '#4a3a63'); g.addColorStop(1, '#8a5a72');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y + 2);
    // Stars
    for (var i = 0; i < 130; i++) {
      var sx = hash(i) * W, sy = hash(i + 500) * 240;
      var tw = 0.35 + 0.65 * Math.abs(Math.sin(st.time * 0.7 + i));
      ctx.globalAlpha = tw * (sy > 200 ? 0.4 : 0.95);
      ctx.fillStyle = i % 9 === 0 ? '#ffe9b0' : '#dfe9ff';
      var r = hash(i + 900) * 1.7 + 0.6;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon + halo
    var halo = ctx.createRadialGradient(985, 104, 10, 985, 104, 150);
    halo.addColorStop(0, 'rgba(255,240,200,0.5)'); halo.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = halo; ctx.fillRect(820, 0, 340, 270);
    ctx.fillStyle = '#f7ecd2';
    ctx.beginPath(); ctx.arc(985, 104, 46, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(210,190,150,0.55)';
    [[968, 88, 9], [1002, 122, 7], [990, 96, 5], [972, 124, 6]].forEach(function (c) {
      ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill();
    });
    // Far hills + pagoda silhouette + village lantern dots
    ctx.fillStyle = '#16223f';
    ctx.beginPath(); ctx.moveTo(0, WATER_Y);
    for (var x = 0; x <= W; x += 60) ctx.lineTo(x, WATER_Y - 46 - hash(x) * 58 - Math.sin(x / 210) * 22);
    ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0e1830';
    ctx.beginPath(); ctx.moveTo(0, WATER_Y);
    for (var x2 = 0; x2 <= W; x2 += 60) ctx.lineTo(x2, WATER_Y - 18 - hash(x2 + 77) * 30);
    ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
    // Pagoda on the right hill
    ctx.fillStyle = '#0a1226';
    var px = 1086, py = WATER_Y - 66;
    ctx.fillRect(px - 13, py, 26, 66);
    [-4, 20, 44].forEach(function (dy, i) {
      var wdt = 52 - i * 11;
      ctx.beginPath();
      ctx.moveTo(px - wdt / 2, py + dy + 14);
      ctx.quadraticCurveTo(px, py + dy - 8, px + wdt / 2, py + dy + 14);
      ctx.lineTo(px + wdt / 2 - 7, py + dy + 14); ctx.lineTo(px - wdt / 2 + 7, py + dy + 14);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillRect(px - 2, py - 22, 4, 20);
    ctx.fillStyle = '#ffca7a';
    ctx.fillRect(px - 5, py + 26, 10, 12); ctx.fillRect(px - 4, py + 50, 8, 10);
    for (var v = 0; v < 26; v++) {
      ctx.globalAlpha = 0.5 + hash(v + 31) * 0.5;
      ctx.fillStyle = v % 3 ? '#ffb84d' : '#ff8a6a';
      ctx.beginPath(); ctx.arc(430 + hash(v + 60) * 640, WATER_Y - 12 - hash(v + 90) * 26, 2.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWater(ctx, st) {
    var g = ctx.createLinearGradient(0, WATER_Y, 0, H);
    g.addColorStop(0, '#274a6e'); g.addColorStop(0.25, '#173453'); g.addColorStop(1, '#081a30');
    ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
    // Moon reflection shimmer
    for (var i = 0; i < 34; i++) {
      var y = WATER_Y + 10 + i * 12.5;
      var wdt = (16 + i * 2.1) * (0.55 + hash(i + 17) * 0.8) + Math.sin(st.time * 1.6 + i * 1.7) * 8;
      ctx.globalAlpha = Math.max(0.02, 0.26 - i * 0.007);
      ctx.fillStyle = '#f2dfae';
      rr(ctx, 985 - wdt / 2 + Math.sin(st.time + i) * 7 + (hash(i + 23) - 0.5) * 34, y, wdt, 3.2, 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Drifting ripple strokes
    ctx.strokeStyle = 'rgba(168,205,235,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (var rI = 0; rI < 46; rI++) {
      var rx = (hash(rI + 200) * W + st.time * (6 + hash(rI) * 10)) % (W + 80) - 40;
      var ry = WATER_Y + 18 + hash(rI + 300) * (H - WATER_Y - 40);
      var len = 18 + hash(rI + 400) * 44;
      ctx.globalAlpha = 0.12 + hash(rI + 700) * 0.3;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + len, ry); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Reeds at the right bank
    ctx.strokeStyle = '#1d3a2e'; ctx.lineWidth = 4;
    for (var rd = 0; rd < 16; rd++) {
      var bx = 1128 + hash(rd + 11) * 66, bh = 58 + hash(rd + 22) * 66;
      var sway = Math.sin(st.time * 1.1 + rd) * 5;
      ctx.beginPath(); ctx.moveTo(bx, WATER_Y + 66);
      ctx.quadraticCurveTo(bx + sway, WATER_Y + 66 - bh * 0.6, bx + sway * 1.8, WATER_Y + 66 - bh);
      ctx.stroke();
      ctx.fillStyle = '#3a2c1c';
      ctx.beginPath(); ctx.ellipse(bx + sway * 1.8, WATER_Y + 60 - bh, 4, 11, sway * 0.03, 0, 7); ctx.fill();
    }
    // Lily pads
    [[520, 640, 34], [612, 676, 26], [452, 700, 30], [1050, 690, 36], [880, 712, 24]].forEach(function (p, i) {
      ctx.fillStyle = i % 2 ? '#1f4d38' : '#276148';
      ctx.beginPath(); ctx.ellipse(p[0], p[1] + Math.sin(st.time + i * 2) * 2, p[2], p[2] * 0.32, 0, 0.5, 5.9); ctx.fill();
    });
    ctx.fillStyle = '#f2a7c3';
    ctx.beginPath(); ctx.ellipse(528, 632 + Math.sin(st.time) * 2, 9, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(528, 630 + Math.sin(st.time) * 2, 3.4, 0, 7); ctx.fill();
  }

  function lantern(ctx, x, y, s, hue, flicker) {
    var glow = ctx.createRadialGradient(x, y, 2, x, y, 66 * s);
    glow.addColorStop(0, 'rgba(255,190,90,' + (0.5 * flicker) + ')');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 70 * s, y - 70 * s, 140 * s, 140 * s);
    ctx.fillStyle = hue;
    ctx.beginPath(); ctx.ellipse(x, y, 15 * s, 19 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,50,20,0.65)'; ctx.lineWidth = 1.6;
    for (var i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.ellipse(x, y, Math.max(3, 15 * s * Math.cos(i * 0.42)), 19 * s, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#7a3a1a';
    ctx.fillRect(x - 8 * s, y - 23 * s, 16 * s, 5 * s);
    ctx.fillRect(x - 8 * s, y + 18 * s, 16 * s, 5 * s);
    ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, y + 23 * s); ctx.lineTo(x, y + 36 * s); ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.ellipse(x, y, 6.5 * s, 10 * s, 0, 0, 7); ctx.fill();
  }

  function drawDock(ctx, st) {
    // String of market lanterns from stall to pole
    ctx.strokeStyle = 'rgba(20,16,30,0.8)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-6, 128);
    ctx.quadraticCurveTo(180, 196, 366, 150); ctx.stroke();
    var hues = ['#ff9a4d', '#ff6a6a', '#ffd76a', '#ff9a4d', '#7fd4c0', '#ff6a6a'];
    for (var i = 0; i < 6; i++) {
      var t = (i + 0.5) / 6;
      var lx = (1 - t) * (1 - t) * -6 + 2 * (1 - t) * t * 180 + t * t * 366;
      var ly = (1 - t) * (1 - t) * 128 + 2 * (1 - t) * t * 196 + t * t * 150;
      ctx.strokeStyle = 'rgba(20,16,30,0.8)';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 13); ctx.stroke();
      lantern(ctx, lx, ly + 32, 0.82, hues[i], 0.85 + Math.sin(st.time * 3 + i * 2.1) * 0.15);
    }
    // Stall awning, far left
    ctx.fillStyle = '#5a2e3e';
    ctx.beginPath(); ctx.moveTo(-8, 300); ctx.lineTo(118, 268); ctx.lineTo(132, 306); ctx.lineTo(-8, 330); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    for (var sI = 0; sI < 4; sI++) {
      ctx.beginPath();
      ctx.moveTo(6 + sI * 32, 296 - sI * 8); ctx.lineTo(24 + sI * 32, 292 - sI * 8);
      ctx.lineTo(30 + sI * 32, 322 - sI * 6); ctx.lineTo(10 + sI * 32, 326 - sI * 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#2c2030'; ctx.fillRect(0, 330, 104, DOCK_Y - 330);
    ctx.fillStyle = '#3d2c3a'; ctx.fillRect(8, 344, 88, 10);
    // Jars on the stall shelf
    ['#c96a4d', '#7fae5a', '#d9a441', '#5d8aa8'].forEach(function (col, j) {
      ctx.fillStyle = col; rr(ctx, 14 + j * 23, 318, 16, 26, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,210,0.75)'; ctx.fillRect(14 + j * 23, 318, 16, 5);
    });
    // Lantern pole at the dock end + its reflection
    ctx.fillStyle = '#241a20'; ctx.fillRect(356, 148, 9, DOCK_Y - 148);
    ctx.fillRect(330, 148, 62, 8);
    lantern(ctx, 360, 196, 1.25 * st.glow, '#ffb84d', 0.9 + Math.sin(st.time * 2.6) * 0.1);
    for (var rf = 0; rf < 12; rf++) {
      ctx.globalAlpha = Math.max(0.03, 0.3 - rf * 0.024);
      ctx.fillStyle = '#ffbe6a';
      var rw = 30 + rf * 5 + Math.sin(st.time * 2 + rf) * 9;
      rr(ctx, 360 - rw / 2, WATER_Y + 170 + rf * 13, rw, 3.6, 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Dock planks + posts
    ctx.fillStyle = '#4a3428'; ctx.fillRect(0, DOCK_Y, 386, 20);
    ctx.fillStyle = '#5d4232';
    for (var p = 0; p < 10; p++) ctx.fillRect(4 + p * 39, DOCK_Y + 2, 34, 16);
    ctx.strokeStyle = 'rgba(20,12,8,0.6)'; ctx.lineWidth = 2;
    for (var p2 = 0; p2 < 10; p2++) { ctx.beginPath(); ctx.moveTo(38 + p2 * 39, DOCK_Y); ctx.lineTo(38 + p2 * 39, DOCK_Y + 20); ctx.stroke(); }
    ctx.fillStyle = '#33241c';
    [36, 168, 300, 372].forEach(function (x) { ctx.fillRect(x, DOCK_Y + 16, 14, 128); });
    ctx.fillStyle = 'rgba(255,190,110,0.13)'; ctx.fillRect(0, DOCK_Y, 386, 5);
    // Crate, bucket of fish, coiled rope
    ctx.fillStyle = '#6e4f33'; rr(ctx, 44, DOCK_Y - 44, 56, 44, 4); ctx.fill();
    ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 3;
    ctx.strokeRect(48, DOCK_Y - 40, 48, 36);
    ctx.beginPath(); ctx.moveTo(48, DOCK_Y - 40); ctx.lineTo(96, DOCK_Y - 4); ctx.moveTo(96, DOCK_Y - 40); ctx.lineTo(48, DOCK_Y - 4); ctx.stroke();
    ctx.fillStyle = '#7d8a94';
    ctx.beginPath(); ctx.moveTo(286, DOCK_Y - 40); ctx.lineTo(330, DOCK_Y - 40); ctx.lineTo(324, DOCK_Y); ctx.lineTo(292, DOCK_Y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fc6d8';
    ctx.beginPath(); ctx.ellipse(308, DOCK_Y - 40, 22, 5, 0, 0, 7); ctx.fill();
    drawFish(ctx, 300, DOCK_Y - 50, 26, MT.SPECIES[1], false, 1);
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(150, DOCK_Y - 6, 26, 8, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(150, DOCK_Y - 10, 19, 6, 0, 0, 7); ctx.stroke();
  }

  // Rod tip position depends on phase/bend; shared by fisher + line.
  function rodTip(st) {
    var bend = st.rodBend || 0;               // 0 straight .. 1 fully loaded
    var lift = st.rodLift || 0;               // aim raise
    return { x: 252 + 148 - bend * 52, y: 398 - lift * 96 + bend * 74 };
  }

  function drawFisher(ctx, st) {
    var tip = rodTip(st);
    var hx = 252, hy = 402;                    // hands
    var lean = (st.rodBend || 0) * 7 - (st.rodLift || 0) * 4;
    ctx.save(); ctx.translate(lean, 0);
    // Legs + boots
    ctx.strokeStyle = '#26303e'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(206, 442); ctx.lineTo(200, DOCK_Y - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(222, 442); ctx.lineTo(236, DOCK_Y - 8); ctx.stroke();
    ctx.fillStyle = '#1a1410';
    rr(ctx, 186, DOCK_Y - 11, 30, 11, 4); ctx.fill();
    rr(ctx, 224, DOCK_Y - 11, 30, 11, 4); ctx.fill();
    // Coat
    var coat = ctx.createLinearGradient(180, 340, 250, 460);
    coat.addColorStop(0, '#2e6e6a'); coat.addColorStop(1, '#1d4a4c');
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(192, 356);
    ctx.quadraticCurveTo(214, 340, 236, 354);
    ctx.quadraticCurveTo(246, 404, 240, 452);
    ctx.lineTo(190, 452);
    ctx.quadraticCurveTo(184, 402, 192, 356);
    ctx.fill();
    ctx.fillStyle = '#e8b84d'; ctx.fillRect(188, 424, 54, 8);       // belt
    ctx.fillStyle = '#f4ead8'; ctx.fillRect(206, 356, 14, 68);      // shirt V
    // Scarf
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(214, 352, 19, 9, 0.15, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(200, 356); ctx.quadraticCurveTo(184 + Math.sin(st.time * 2.2) * 4, 388, 192, 410);
    ctx.lineTo(206, 404); ctx.quadraticCurveTo(204, 380, 210, 360); ctx.closePath(); ctx.fill();
    // Head + straw hat
    ctx.fillStyle = '#e8b58c';
    ctx.beginPath(); ctx.arc(216, 330, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a20';
    ctx.beginPath(); ctx.arc(222, 328, 2.6, 0, 7); ctx.fill();      // eye
    ctx.strokeStyle = '#b07a52'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(226, 338, 5, 0.4, 2.2); ctx.stroke(); // smile
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.ellipse(214, 316, 34, 9, -0.08, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(214, 308, 19, 12, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b03a3a'; ctx.fillRect(196, 311, 37, 6);
    // Arms to the rod handle
    ctx.strokeStyle = '#2e6e6a'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(232, 372); ctx.quadraticCurveTo(252, 388, hx, hy); ctx.stroke();
    ctx.strokeStyle = '#275c5a';
    ctx.beginPath(); ctx.moveTo(228, 384); ctx.quadraticCurveTo(240, 404, hx - 14, hy + 12); ctx.stroke();
    ctx.fillStyle = '#e8b58c';
    ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(hx - 14, hy + 12, 6.4, 0, 7); ctx.fill();
    ctx.restore();
    // Rod: quadratic curve, bend grows with load
    var bend = st.rodBend || 0;
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx - 26, hy + 20); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#a8743f'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(hx + 86, hy - 66 - (st.rodLift || 0) * 60 + bend * 30, tip.x, tip.y);
    ctx.stroke();
    // Reel
    ctx.fillStyle = '#c9a441';
    ctx.beginPath(); ctx.arc(hx - 4, hy + 16, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a5a1e';
    ctx.beginPath(); ctx.arc(hx - 4, hy + 16, 4.4, 0, 7); ctx.fill();
    return tip;
  }

  function drawLineAndBobber(ctx, st, tip) {
    if (!st.lineTo) return;
    var p = st.lineTo;
    ctx.strokeStyle = 'rgba(240,246,255,0.88)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    var sag = st.phase === 'fight' ? 6 : 44;
    ctx.quadraticCurveTo((tip.x + p.x) / 2, Math.max(tip.y, p.y) + sag, p.x, p.y);
    ctx.stroke();
    if (st.showBobber) {
      var bob = Math.sin(st.time * 2.4) * 2.4 + (st.bobberDip || 0);
      ctx.save(); ctx.translate(p.x, p.y + bob);
      ctx.rotate(Math.sin(st.time * 1.8) * 0.14);
      ctx.fillStyle = '#f4f0e6';
      ctx.beginPath(); ctx.ellipse(0, 3, 8, 10, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.ellipse(0, 3, 8, 10, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-1.6, -17, 3.2, 12);
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, -18, 3.6, 0, 7); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 2;
      for (var i = 0; i < 2; i++) {
        var rr2 = 15 + i * 13 + Math.sin(st.time * 2 + i) * 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, rr2, rr2 * 0.3, 0, 0, 7); ctx.stroke();
      }
    }
  }

  function drawParticles(ctx, st) {
    (st.particles || []).forEach(function (pt) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    (st.rings || []).forEach(function (ring) {
      ctx.globalAlpha = Math.max(0, ring.life * 0.8);
      ctx.strokeStyle = '#cfe8fa'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(ring.x, ring.y, ring.r, ring.r * 0.32, 0, 0, 7); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  // ---- HUD & panels ------------------------------------------------------------
  function pill(ctx, x, y, label, value, accent) {
    ctx.font = '700 19px "Trebuchet MS", system-ui, sans-serif';
    var w = ctx.measureText(label + ' ' + value).width + 34;
    ctx.fillStyle = 'rgba(10,18,36,0.78)';
    rr(ctx, x, y, w, 40, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, label, x + 16, y + 21, 18, '#aebfdc', 'left', 600);
    text(ctx, value, x + 16 + ctx.measureText(label + ' ').width, y + 21, 20, accent || '#fff3d6', 'left', 800);
    return w;
  }

  function drawHud(ctx, st) {
    var L = st.ledger, worth = MT.dayWorth(L);
    var weather = MT.weatherById(L.weather);
    var x = 18;
    x += pill(ctx, x, 16, '🪙', String(L.coins), '#ffd76a') + 10;
    x += pill(ctx, x, 16, '🐟 caught', String(L.totalCatches)) + 10;
    x += pill(ctx, x, 16, '📅 Day', L.day + ' · ' + L.castsLeft + ' casts') + 10;
    x += pill(ctx, x, 16, weather.icon, weather.label) + 10;
    var baitName = MT.CATALOG.bait.tiers[L.gear.baitTier].name;
    var baitCount = L.gear.baitTier === 0 ? '∞' : String(L.gear.baitOwned[L.gear.baitTier]);
    pill(ctx, x, 16, '🪱', baitName + ' ×' + baitCount, '#bfe3c0');
    text(ctx, 'today: ' + worth.todayCoins + ' 🪙 · ' + worth.todayCatches + ' fish',
      W - 20, 36, 18, 'rgba(230,238,255,0.92)', 'right', 700);
    // Controls hint, bottom right
    if (st.phase === 'aim' || st.phase === 'waiting' || st.phase === 'charging') {
      text(ctx, 'SPACE cast / hook / reel · ←→ aim · S shop · L log · R restart',
        W - 18, H - 20, 16, 'rgba(210,224,248,0.75)', 'right', 600);
    }
  }

  function banner(ctx, title, sub, y) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    text(ctx, title, 648, y, 52, '#fff3d6', 'center', 900);
    ctx.restore();
    if (sub) text(ctx, sub, 648, y + 44, 21, '#cfe0f8', 'center', 600);
  }

  function drawPower(ctx, st) {
    var x = 430, y = H - 64, w = 340, h = 22;
    text(ctx, 'CAST POWER', x, y - 18, 16, '#cfe0f8', 'left', 800);
    ctx.fillStyle = 'rgba(10,18,36,0.8)'; rr(ctx, x, y, w, h, 11); ctx.fill();
    var g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7fd4a0'); g.addColorStop(0.6, '#ffd76a'); g.addColorStop(1, '#ff7a5c');
    ctx.fillStyle = g; rr(ctx, x + 3, y + 3, (w - 6) * st.power, h - 6, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,160,0.6)'; ctx.lineWidth = 1.6;
    rr(ctx, x, y, w, h, 11); ctx.stroke();
    text(ctx, 'release SPACE to cast!', x + w + 16, y + 12, 18, '#ffe9b0', 'left', 700);
  }

  function drawFightMeters(ctx, st) {
    var f = st.fight, gear = MT.gearStats(st.ledger.gear);
    var x = 400, y = H - 98, w = 520, h = 26;
    var frac = Math.min(1, f.tension / gear.breakAt);
    text(ctx, 'LINE TENSION', x, y - 20, 17, '#cfe0f8', 'left', 800);
    text(ctx, f.distance.toFixed(1) + ' m to the net', x + w, y - 20, 18, '#ffe9b0', 'right', 800);
    ctx.fillStyle = 'rgba(10,18,36,0.85)'; rr(ctx, x, y, w, h, 13); ctx.fill();
    var g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#57c98a'); g.addColorStop(0.55, '#ffd76a');
    g.addColorStop(0.82, '#ff9a4d'); g.addColorStop(1, '#ff4d4d');
    ctx.fillStyle = g; rr(ctx, x + 3, y + 3, (w - 6) * frac, h - 6, 10); ctx.fill();
    // Danger zone hatch
    ctx.fillStyle = 'rgba(255,60,60,0.28)';
    rr(ctx, x + w * 0.82, y + 3, w * 0.18 - 3, h - 6, 8); ctx.fill();
    ctx.strokeStyle = frac > 0.82 ? '#ff6a6a' : 'rgba(255,220,160,0.6)';
    ctx.lineWidth = frac > 0.82 ? 3 : 1.6;
    rr(ctx, x, y, w, h, 13); ctx.stroke();
    var hint, color = '#e6eefc';
    if (frac > 0.82) { hint = '⚠ EASE OFF — THE LINE IS ABOUT TO SNAP!'; color = '#ff9a8a'; }
    else if (f.slackTime > 1.4) { hint = '⚠ TOO MUCH SLACK — REEL, OR IT SLIPS THE HOOK!'; color = '#ffd76a'; }
    else if (f.jumpTime > 0) hint = 'It leaps! Don’t reel into the jump…';
    else if (f.runTime > 0) hint = 'It runs! Let it tire, then reel.';
    else hint = 'Hold SPACE to reel it in.';
    text(ctx, hint, x + w / 2, y + h + 24, 19, color, 'center', 800);
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(13,20,40,0.94)';
    rr(ctx, x, y, w, h, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,110,0.75)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,196,110,0.25)'; ctx.lineWidth = 1.2;
    rr(ctx, x + 7, y + 7, w - 14, h - 14, 17); ctx.stroke();
  }

  function drawCatchCard(ctx, st) {
    var c = st.catchCard;
    var x = 640, y = 118, w = 472, h = 330;
    panel(ctx, x, y, w, h);
    text(ctx, c.trophy ? '🏆 TROPHY CATCH!' : '🎉 CAUGHT!', x + w / 2, y + 42, 34,
      c.trophy ? '#ffd76a' : '#fff3d6', 'center', 900);
    // Spotlight pool behind the fish
    var pool = ctx.createRadialGradient(x + w / 2, y + 148, 8, x + w / 2, y + 148, 150);
    pool.addColorStop(0, 'rgba(255,220,150,0.4)'); pool.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = pool; ctx.fillRect(x + 30, y + 60, w - 60, 180);
    drawFish(ctx, x + w / 2, y + 150, Math.min(118, 62 + c.kg * 7), c.species, false, 1);
    text(ctx, c.species.name, x + w / 2, y + 224, 32, '#ffffff', 'center', 900);
    text(ctx, c.species.rarity.toUpperCase(), x + w / 2, y + 254, 17,
      MT.RARITY_COLOR[c.species.rarity], 'center', 900);
    text(ctx, c.kg.toFixed(2) + ' kg', x + w / 2 - 118, y + 292, 24, '#cfe0f8', 'center', 800);
    text(ctx, '+ ' + c.value + ' 🪙', x + w / 2 + 118, y + 292, 26, '#ffd76a', 'center', 900);
    // Recent log strip under the card: the counted day so far.
    var lx = 640, ly = 466, lw = 472, lh = 196;
    panel(ctx, lx, ly, lw, lh);
    var worth = MT.dayWorth(st.ledger);
    text(ctx, '📒 Catch log — today worth ' + worth.todayCoins + ' 🪙', lx + 24, ly + 32, 20, '#ffe9b0', 'left', 800);
    st.ledger.log.slice(0, 4).forEach(function (e, i) {
      var ey = ly + 64 + i * 30;
      text(ctx, (i + 1) + '. ' + e.name, lx + 26, ey, 19, '#e6eefc', 'left', 700);
      text(ctx, e.kg.toFixed(2) + ' kg', lx + 300, ey, 18, '#aebfdc', 'right', 600);
      text(ctx, e.value + ' 🪙', lx + lw - 26, ey, 19, '#ffd76a', 'right', 800);
    });
    text(ctx, 'caught so far: ' + st.ledger.totalCatches + ' fish · SPACE to cast again',
      lx + lw / 2, ly + lh - 24, 17, '#9fb4d8', 'center', 600);
  }

  // Shop layout is exported so boot-game can hit-test the same rectangles.
  function shopButtons(st) {
    var buttons = [];
    MT.SHOP_KINDS.forEach(function (kind, col) {
      var x = 118 + col * 252, w = 232;
      if (kind === 'bait') {
        [1, 2, 3].forEach(function (tier, i) {
          buttons.push({ x: x + 14, y: 356 + i * 78, w: w - 28, h: 64, kind: 'bait', baitTier: tier });
        });
      } else {
        buttons.push({ x: x + 14, y: 512, w: w - 28, h: 64, kind: kind });
      }
    });
    return buttons;
  }

  function drawShop(ctx, st) {
    ctx.fillStyle = 'rgba(5,9,20,0.55)'; ctx.fillRect(0, 0, W, H);
    var worth = MT.dayWorth(st.ledger);
    panel(ctx, 84, 78, 1032, 596);
    text(ctx, '🏮 Night-Market Tackle Stall', W / 2, 126, 38, '#fff3d6', 'center', 900);
    text(ctx, '🪙 ' + st.ledger.coins + ' in pocket · today’s catch worth ' + worth.todayCoins +
      ' 🪙 · lifetime ' + worth.lifetimeEarned + ' 🪙',
      W / 2, 166, 20, '#ffd76a', 'center', 700);
    var buttons = shopButtons(st);
    MT.SHOP_KINDS.forEach(function (kind, col) {
      var cat = MT.CATALOG[kind];
      var x = 118 + col * 252, w = 232;
      ctx.fillStyle = 'rgba(28,40,70,0.85)';
      rr(ctx, x, 196, w, 440, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(140,170,220,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, cat.icon + ' ' + cat.label, x + w / 2, 228, 22, '#ffffff', 'center', 900);
      if (kind === 'bait') {
        text(ctx, 'selected: ' + cat.tiers[st.ledger.gear.baitTier].name,
          x + w / 2, 262, 16, '#bfe3c0', 'center', 700);
        text(ctx, 'press B to switch bait', x + w / 2, 286, 15, '#8fa5c8', 'center', 600);
        [1, 2, 3].forEach(function (tier, i) {
          var item = cat.tiers[tier];
          var owned = st.ledger.gear.baitOwned[tier];
          var afford = st.ledger.coins >= item.price;
          ctx.fillStyle = afford ? '#2e6e4e' : '#3a4356';
          rr(ctx, x + 14, 356 + i * 78, w - 28, 64, 12); ctx.fill();
          ctx.strokeStyle = afford ? '#7fd4a0' : '#5a657a'; ctx.lineWidth = 1.6; ctx.stroke();
          text(ctx, item.name + ' ×5', x + w / 2, 356 + i * 78 + 20, 18, '#ffffff', 'center', 800);
          text(ctx, item.price + ' 🪙 · own ' + owned, x + w / 2, 356 + i * 78 + 44, 16,
            afford ? '#ffd76a' : '#9aa5b5', 'center', 700);
        });
        text(ctx, 'Worms are free & endless.', x + w / 2, 616, 15, '#8fa5c8', 'center', 600);
      } else {
        var cur = st.ledger.gear[kind];
        text(ctx, 'now: ' + cat.tiers[cur].name, x + w / 2, 266, 17, '#bfe3c0', 'center', 700);
        // Tier pips
        for (var p = 0; p < cat.tiers.length; p++) {
          ctx.fillStyle = p <= cur ? '#ffd76a' : '#44506a';
          ctx.beginPath(); ctx.arc(x + w / 2 - 36 + p * 24, 296, 7, 0, 7); ctx.fill();
        }
        if (cur + 1 < cat.tiers.length) {
          var next = cat.tiers[cur + 1];
          text(ctx, 'next:', x + w / 2, 340, 16, '#8fa5c8', 'center', 600);
          text(ctx, next.name, x + w / 2, 372, 21, '#ffffff', 'center', 900);
          // Blurb, wrapped by hand to the column width
          var words = next.blurb.split(' '), lines = [''], li = 0;
          words.forEach(function (word) {
            if ((lines[li] + ' ' + word).length > 24) { lines.push(word); li++; }
            else lines[li] = (lines[li] + ' ' + word).trim();
          });
          lines.forEach(function (line, i) {
            text(ctx, line, x + w / 2, 404 + i * 24, 16, '#aebfdc', 'center', 600);
          });
          var afford2 = st.ledger.coins >= next.price;
          ctx.fillStyle = afford2 ? '#2e6e4e' : '#3a4356';
          rr(ctx, x + 14, 512, w - 28, 64, 12); ctx.fill();
          ctx.strokeStyle = afford2 ? '#7fd4a0' : '#5a657a'; ctx.lineWidth = 1.6; ctx.stroke();
          text(ctx, 'BUY · ' + next.price + ' 🪙', x + w / 2, 544, 21,
            afford2 ? '#ffffff' : '#9aa5b5', 'center', 900);
        } else {
          text(ctx, '★ finest in the market ★', x + w / 2, 380, 18, '#ffd76a', 'center', 800);
        }
      }
    });
    text(ctx, (st.shopMessage || 'Click a green button to buy · S or ESC to close'),
      W / 2, 652, 18, '#cfe0f8', 'center', 700);
    return buttons;
  }

  function drawLog(ctx, st) {
    ctx.fillStyle = 'rgba(5,9,20,0.55)'; ctx.fillRect(0, 0, W, H);
    var worth = MT.dayWorth(st.ledger);
    panel(ctx, 64, 66, 1072, 620);
    text(ctx, '📒 Fisher’s Log & Collection', W / 2, 112, 36, '#fff3d6', 'center', 900);
    text(ctx, 'today worth ' + worth.todayCoins + ' 🪙 (' + worth.todayCatches + ' fish) · lifetime ' +
      worth.lifetimeEarned + ' 🪙 · ' + worth.speciesFound + '/' + MT.SPECIES.length + ' species found',
      W / 2, 150, 20, '#ffd76a', 'center', 700);
    MT.SPECIES.forEach(function (sp, i) {
      var col = i % 7, row = Math.floor(i / 7);
      var x = 92 + col * 148, y = 178 + row * 176, w = 136, h = 162;
      var slot = st.ledger.collection[sp.id];
      ctx.fillStyle = slot ? 'rgba(30,46,80,0.9)' : 'rgba(20,26,44,0.85)';
      rr(ctx, x, y, w, h, 14); ctx.fill();
      ctx.strokeStyle = slot ? MT.RARITY_COLOR[sp.rarity] : 'rgba(120,140,180,0.3)';
      ctx.lineWidth = slot ? 2 : 1.2; ctx.stroke();
      if (slot) {
        drawFish(ctx, x + w / 2, y + 52, 52, sp, false, 1);
        text(ctx, sp.name, x + w / 2, y + 100, 15, '#ffffff', 'center', 800);
        text(ctx, '× ' + slot.count + ' · best ' + slot.bestKg.toFixed(2) + ' kg',
          x + w / 2, y + 124, 14, '#aebfdc', 'center', 600);
        text(ctx, sp.rarity, x + w / 2, y + 144, 13, MT.RARITY_COLOR[sp.rarity], 'center', 800);
      } else {
        drawFish(ctx, x + w / 2, y + 52, 52, sp, false, 0.16);
        text(ctx, '? ? ?', x + w / 2, y + 100, 17, '#7d8fb3', 'center', 800);
        text(ctx, 'not caught yet', x + w / 2, y + 126, 13, '#5f7196', 'center', 600);
      }
    });
    var recent = st.ledger.log.slice(0, 3).map(function (e) {
      return e.name + ' ' + e.kg.toFixed(2) + 'kg (' + e.value + '🪙)';
    }).join('   ·   ');
    text(ctx, recent ? 'latest: ' + recent : 'No catches yet — the lake is waiting.',
      W / 2, 566, 18, '#cfe0f8', 'center', 600);
    text(ctx, 'L or ESC to close', W / 2, 606, 16, '#8fa5c8', 'center', 600);
  }

  function drawDayEnd(ctx, st) {
    ctx.fillStyle = 'rgba(5,9,20,0.6)'; ctx.fillRect(0, 0, W, H);
    var s = st.daySummary;
    panel(ctx, 330, 150, 540, 430);
    text(ctx, '🌅 Day ' + s.day + ' is done', W / 2, 212, 40, '#fff3d6', 'center', 900);
    text(ctx, 'The market packs up. The lake keeps its secrets.', W / 2, 254, 18, '#aebfdc', 'center', 600);
    var rows = [
      ['Fish caught today', String(s.todayCatches)],
      ['Today was worth', s.todayCoins + ' 🪙'],
      ['Coins in pocket', s.coinsInPocket + ' 🪙'],
      ['Lifetime earnings', s.lifetimeEarned + ' 🪙'],
      ['Species in the log', s.speciesFound + ' / ' + MT.SPECIES.length]
    ];
    rows.forEach(function (row, i) {
      var y = 308 + i * 42;
      text(ctx, row[0], 410, y, 20, '#cfe0f8', 'left', 600);
      text(ctx, row[1], 790, y, 22, '#ffd76a', 'right', 900);
    });
    var nextWeather = MT.weatherById(st.ledger.weather);
    text(ctx, 'Tomorrow: ' + nextWeather.icon + ' ' + nextWeather.label + ' — ' + nextWeather.blurb,
      W / 2, 532, 18, '#bfe3c0', 'center', 700);
    text(ctx, 'Press SPACE for day ' + st.ledger.day, W / 2, 566, 20, '#ffffff', 'center', 800);
  }

  function drawWeatherFx(ctx, st) {
    if (st.ledger.weather === 'rain') {
      ctx.strokeStyle = 'rgba(170,205,240,0.5)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (var i = 0; i < 90; i++) {
        var x = (hash(i + 40) * W + st.time * 60) % W;
        var y = (hash(i + 80) * H + st.time * 520) % H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 15); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(180,215,245,0.4)';
      for (var rI = 0; rI < 22; rI++) {
        var rx = hash(rI + 900) * W;
        var ry = WATER_Y + 24 + hash(rI + 950) * (H - WATER_Y - 60);
        var ph = (st.time * 1.4 + hash(rI)) % 1;
        ctx.globalAlpha = (1 - ph) * 0.55;
        ctx.beginPath(); ctx.ellipse(rx, ry, 4 + ph * 15, (4 + ph * 15) * 0.32, 0, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (st.ledger.weather === 'windy') {
      ctx.strokeStyle = 'rgba(220,235,255,0.35)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (var wI = 0; wI < 7; wI++) {
        var wy = 120 + wI * 52 + Math.sin(st.time * 2 + wI) * 8;
        var wx = ((st.time * 190 + wI * 260) % (W + 320)) - 160;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 60, wy - 12, wx + 130, wy);
        ctx.stroke();
      }
    }
  }

  // ---- Master render -----------------------------------------------------------
  function render(ctx, st) {
    ctx.clearRect(0, 0, W, H);
    drawSky(ctx, st);
    drawWater(ctx, st);
    // Fish shadows under the surface
    (st.shadows || []).forEach(function (sh) {
      drawFish(ctx, sh.x, sh.y, sh.size, sh.species, sh.dir < 0, 0.17);
    });
    // Fight fish (in water or leaping)
    if (st.fightFish) {
      var ff = st.fightFish;
      ctx.save();
      ctx.translate(ff.x, ff.y);
      ctx.rotate(ff.angle || 0);
      drawFish(ctx, 0, 0, ff.size, ff.species, ff.flip, 1);
      ctx.restore();
    }
    drawDock(ctx, st);
    var tip = drawFisher(ctx, st);
    drawLineAndBobber(ctx, st, tip);
    drawParticles(ctx, st);
    drawWeatherFx(ctx, st);

    if (st.phase === 'aim' || st.shot === 'cover') {
      banner(ctx, '🌙 MOONLIT TACKLE', 'a night-market fishing game', 96);
    }
    if (st.phase === 'aim') {
      // Aim guide: dotted arc toward the water
      ctx.fillStyle = 'rgba(255,233,176,0.85)';
      for (var d = 0; d < 9; d++) {
        var t = d / 8;
        var gx = tip.x + t * (st.aimX - tip.x);
        var gy = tip.y + t * (WATER_Y + 120 - tip.y) - Math.sin(t * Math.PI) * (60 + st.aimAngle * 1.6);
        ctx.globalAlpha = 0.25 + t * 0.65;
        ctx.beginPath(); ctx.arc(gx, gy, 3.4, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      text(ctx, 'aim ' + Math.round(st.aimAngle) + '° · ← → to adjust · hold SPACE for power',
        690, H - 34, 19, '#ffe9b0', 'center', 700);
    }
    if (st.phase === 'charging') drawPower(ctx, st);
    if (st.phase === 'bite') {
      var bx = st.lineTo.x, by = st.lineTo.y - 74 + Math.sin(st.time * 14) * 5;
      ctx.fillStyle = '#ffcf3d';
      ctx.beginPath(); ctx.arc(bx, by, 27, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c96a12'; ctx.lineWidth = 3.4; ctx.stroke();
      text(ctx, '!', bx, by + 2, 40, '#7a3a00', 'center', 900);
      text(ctx, 'PRESS SPACE — HOOK IT!', W / 2 + 120, 150, 34, '#ffd76a', 'center', 900);
    }
    if (st.phase === 'waiting' && !st.shot) {
      text(ctx, '…watch the bobber…', W / 2 + 160, 140, 22, 'rgba(220,235,255,0.9)', 'center', 600);
    }
    if (st.phase === 'fight') drawFightMeters(ctx, st);
    if (st.message && st.phase !== 'shop' && st.phase !== 'log') {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
      text(ctx, st.message, W / 2 + 110, st.phase === 'fight' ? 132 : 196, 27, '#fff3d6', 'center', 900);
      ctx.restore();
    }
    drawHud(ctx, st);
    if (st.phase === 'catch') drawCatchCard(ctx, st);
    if (st.phase === 'shop') drawShop(ctx, st);
    if (st.phase === 'log') drawLog(ctx, st);
    if (st.phase === 'dayend') drawDayEnd(ctx, st);
  }

  MT.render = render;
  MT.drawFish = drawFish;
  MT.shopButtons = shopButtons;
  MT.VIEW = { W: W, H: H, WATER_Y: WATER_Y, DOCK_Y: DOCK_Y };
})(typeof window !== 'undefined' ? window : globalThis);
