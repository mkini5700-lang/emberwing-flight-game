// Emberwing HUD — compass tape, speed/altitude tapes, fuel and hull bars,
// minimap, objective banner, target marker, mission board and debrief.
(function () {
  'use strict';
  var P = EW.PAL;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = P.panel;
    ctx.strokeStyle = P.panelLine; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y);
    ctx.arcTo(x + w, y, x + w, y + h, 8); ctx.arcTo(x + w, y + h, x, y + h, 8);
    ctx.arcTo(x, y + h, x, y, 8); ctx.arcTo(x, y, x + w, y, 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.fillStyle = color || P.hud;
    ctx.font = (weight || 700) + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y);
  }

  function drawHud(ctx, W, H, state) {
    var p = state.plane, m = state.mission;
    drawCompassTape(ctx, W, state);
    drawSpeedTape(ctx, W, H, state);
    drawAltitudeTape(ctx, W, H, state);
    drawObjective(ctx, W, state);
    drawSystems(ctx, W, H, state);
    drawMinimap(ctx, W, H, state);
    drawTargetMarker(ctx, W, H, state);
    drawWarnings(ctx, W, H, state);
    if (m && m.bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = EW.clamp(m.bannerTimer, 0, 1);
      text(ctx, m.banner, W / 2, H * 0.24, 26, P.accent, 'center', 800);
      ctx.restore();
    }
    if (state.messageTimer > 0) {
      text(ctx, state.message, W / 2,
        state.camera === 'cockpit' ? H * 0.655 : H * 0.88, 17, P.hud, 'center', 700);
    }
  }

  function drawCompassTape(ctx, W, state) {
    var hdg = EW.headingDeg(state.plane.heading);
    var w = Math.min(372, W * 0.46), x = W / 2 - w / 2, y = 12;
    panel(ctx, x, y, w, 44);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 4, y + 2, w - 8, 40); ctx.clip();
    var pxPerDeg = w / 110;
    var firstDeg = Math.floor((hdg - 60) / 5) * 5;
    for (var absDeg = firstDeg; absDeg <= hdg + 60; absDeg += 5) {
      var d = absDeg - hdg;
      var deg = ((absDeg % 360) + 360) % 360;
      var tx = W / 2 + d * pxPerDeg;
      var major = deg % 30 === 0;
      ctx.strokeStyle = major ? P.hud : P.hudDim;
      ctx.lineWidth = major ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.moveTo(tx, y + 30); ctx.lineTo(tx, y + (major ? 18 : 24));
      ctx.stroke();
      if (major) {
        var label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S'
          : deg === 270 ? 'W' : String(deg / 10);
        text(ctx, label, tx, y + 15, deg % 90 === 0 ? 15 : 12,
          deg % 90 === 0 ? P.accent : P.hud, 'center', 800);
      }
    }
    ctx.restore();
    ctx.fillStyle = P.accent;
    ctx.beginPath();
    ctx.moveTo(W / 2, y + 44); ctx.lineTo(W / 2 - 8, y + 32); ctx.lineTo(W / 2 + 8, y + 32);
    ctx.closePath(); ctx.fill();
    panel(ctx, W / 2 - 52, y + 46, 104, 30);
    text(ctx, 'HDG ' + EW.pad3(hdg) + '\u00B0', W / 2, y + 67, 17, P.hud, 'center', 800);
  }

  function tape(ctx, x, y, w, h, value, step, pxPerUnit, format) {
    panel(ctx, x, y, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 2, y + 3, w - 4, h - 6); ctx.clip();
    var base = Math.round(value / step) * step;
    for (var i = -7; i <= 7; i++) {
      var v = base + i * step;
      if (v < 0) continue;
      var ty = y + h / 2 - (v - value) * pxPerUnit;
      if (ty < y + 8 || ty > y + h - 4) continue;
      ctx.strokeStyle = P.hudDim; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + w - 14, ty); ctx.lineTo(x + w - 4, ty); ctx.stroke();
      text(ctx, format(v), x + w - 18, ty + 4, 12, P.hudDim, 'right', 600);
    }
    ctx.restore();
  }

  function drawSpeedTape(ctx, W, H, state) {
    var p = state.plane;
    var kt = EW.flight.knots(p);
    var x = 14, y = H * 0.3, w = 86, h = H * 0.36;
    tape(ctx, x, y, w, h, kt, 10, 2.1, function (v) { return String(v); });
    // Stall band on the tape.
    var stallKt = Math.round(EW.FLY.stallSpeed * 1.944);
    var sy = y + h / 2 - (stallKt - kt) * 2.1;
    if (sy > y && sy < y + h) {
      ctx.fillStyle = 'rgba(255,80,64,0.75)';
      ctx.fillRect(x + w - 7, sy, 4, y + h - sy);
    }
    panel(ctx, x - 2, y + h / 2 - 21, w + 12, 42);
    text(ctx, String(kt), x + w - 16, y + h / 2 + 2, 24, p.stalled ? P.bad : P.hud, 'right', 800);
    text(ctx, 'KNOTS', x + 10, y + h / 2 + 15, 10, P.hudDim, 'left', 700);
    text(ctx, 'SPD', x + w / 2, y - 8, 12, P.hudDim, 'center', 800);
  }

  function drawAltitudeTape(ctx, W, H, state) {
    var p = state.plane;
    var ft = EW.flight.feet(p);
    var w = 96, x = W - w - 14, y = H * 0.3, h = H * 0.36;
    tape(ctx, x, y, w, h, ft, 100, 0.34, function (v) { return String(v); });
    panel(ctx, x - 10, y + h / 2 - 21, w + 12, 42);
    text(ctx, String(ft), x + w - 8, y + h / 2 + 2, 23, P.hud, 'right', 800);
    text(ctx, 'ALT FT', x + 4, y + h / 2 + 15, 10, P.hudDim, 'left', 700);
    var agl = EW.flight.aglFeet(p);
    text(ctx, 'AGL ' + agl + ' ft', x + w / 2, y + h + 19, 13,
      agl < 220 ? P.warn : P.hudDim, 'center', 700);
    var fpm = Math.round(p.vy * 196.85 / 50) * 50;
    text(ctx, (fpm >= 0 ? '\u25B2 +' : '\u25BC ') + fpm + ' fpm', x + w / 2, y - 8, 12,
      P.hudDim, 'center', 700);
  }

  function drawObjective(ctx, W, state) {
    var m = state.mission;
    if (!m) return;
    panel(ctx, 14, 12, 248, 88);
    text(ctx, m.card.name.toUpperCase(), 26, 36, 14.5, P.accent, 'left', 800);
    wrapText(ctx, m.objective, 26, 57, 224, 14, P.hud);
    text(ctx, EW.missions.formatTime(m.time), 250, 36, 16, P.hud, 'right', 800);
    if (m.rings.length) {
      text(ctx, 'RINGS ' + m.ringAt + '/' + m.rings.length, 250, 92, 12.5, P.hudDim, 'right', 700);
    } else if (m.card.id === 'cargo') {
      text(ctx, 'CRATES ' + m.cratesLeft + '  SCORE ' + m.score, 250, 92, 12.5, P.hudDim, 'right', 700);
    }
  }
  function wrapText(ctx, str, x, y, maxW, size, color) {
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    var words = str.split(' '), line = '', ly = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        text(ctx, line, x, ly, size, color, 'left', 600);
        line = words[i]; ly += size + 3;
      } else line = test;
    }
    if (line) text(ctx, line, x, ly, size, color, 'left', 600);
    return ly;
  }

  function bar(ctx, x, y, w, label, frac, color, valueText) {
    text(ctx, label, x, y + 4, 11, P.hudDim, 'left', 800);
    ctx.fillStyle = 'rgba(255,233,201,0.16)';
    ctx.fillRect(x + 44, y - 7, w, 13);
    ctx.fillStyle = color;
    ctx.fillRect(x + 44, y - 7, w * EW.clamp(frac, 0, 1), 13);
    ctx.strokeStyle = P.panelLine; ctx.lineWidth = 1;
    ctx.strokeRect(x + 44, y - 7, w, 13);
    text(ctx, valueText, x + 52 + w, y + 4, 12, P.hud, 'left', 700);
  }

  function drawSystems(ctx, W, H, state) {
    var p = state.plane;
    var x = 14, y = H - 96;
    panel(ctx, x, y, 318, 82);
    bar(ctx, x + 14, y + 22, 128, 'FUEL', p.fuel / 100,
      p.fuel < 22 ? P.bad : P.accent, Math.round(p.fuel) + '%');
    bar(ctx, x + 14, y + 46, 128, 'HULL', p.hull / 100,
      p.hull < 40 ? P.bad : P.good, Math.round(p.hull) + '%');
    bar(ctx, x + 14, y + 70, 128, 'THR', p.throttle, '#59e3d0',
      Math.round(p.throttle * 100) + '%');
    text(ctx, p.gear ? 'GEAR DOWN' : 'GEAR UP', x + 304, y + 22, 12,
      p.gear ? P.good : P.hudDim, 'right', 800);
    text(ctx, state.camera === 'cockpit' ? 'COCKPIT [C]' : 'CHASE [C]',
      x + 304, y + 70, 11, P.hudDim, 'right', 700);
  }

  function drawMinimap(ctx, W, H, state) {
    var p = state.plane, m = state.mission;
    var r = 62, cx = W - r - 16, cy = H - r - 16;
    ctx.fillStyle = 'rgba(10,26,44,0.78)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.panelLine; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
    var scale = r / 3300;
    function mx(x) { return cx + x * scale; }
    function mz(z) { return cy + z * scale; }
    var i;
    for (i = 0; i < EW.world.ISLANDS.length; i++) {
      var isle = EW.world.ISLANDS[i];
      ctx.fillStyle = i === 0 ? '#7fae6d' : '#5d8f63';
      ctx.beginPath();
      ctx.ellipse(mx(isle.x), mz(isle.z), isle.r * scale * 0.82, isle.r * scale * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    var v = EW.world.VOLCANO;
    ctx.fillStyle = '#6e5560';
    ctx.beginPath(); ctx.arc(mx(v.x), mz(v.z), v.r * scale * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a30';
    ctx.beginPath(); ctx.arc(mx(v.x), mz(v.z), 5, 0, Math.PI * 2); ctx.fill();
    // Runway tick and home label.
    ctx.fillStyle = '#f5eedd';
    ctx.fillRect(mx(0) - 1.5, mz(0) - 9, 3, 18);
    text(ctx, 'HOME', mx(0) + 6, mz(0) + 4, 9, P.hudDim, 'left', 700);
    if (m) {
      for (i = 0; i < m.rings.length; i++) {
        var ring = m.rings[i];
        ctx.strokeStyle = ring.done ? P.good : i === m.ringAt ? P.ringNext : P.ringLater;
        ctx.lineWidth = i === m.ringAt ? 2.6 : 1.6;
        ctx.beginPath(); ctx.arc(mx(ring.x), mz(ring.z), i === m.ringAt ? 6 : 4.4, 0, Math.PI * 2); ctx.stroke();
      }
      if (m.target) {
        ctx.strokeStyle = P.ringNext; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(mx(m.target.x), mz(m.target.z), 7, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = P.ringNext;
        ctx.beginPath(); ctx.arc(mx(m.target.x), mz(m.target.z), 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Plane wedge, rotated to heading (north up).
    ctx.save();
    ctx.translate(mx(p.x), mz(p.z));
    ctx.rotate(p.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.planeStripe; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
    ctx.restore();
    text(ctx, 'N', cx, cy - r + 15, 13, P.accent, 'center', 800);
  }

  function drawTargetMarker(ctx, W, H, state) {
    var m = state.mission;
    if (!m || state.mode !== 'fly') return;
    var target = EW.missions.nextTarget(m);
    if (!target) return;
    var p = state.plane;
    var dist = Math.round(Math.sqrt(
      Math.pow(target.x - p.x, 2) + Math.pow(target.z - p.z, 2)));
    var pt = EW.render.project(target.x, target.y || 60, target.z);
    var onScreen = pt && pt.x > 60 && pt.x < W - 60 && pt.y > 90 && pt.y < H - 60;
    if (onScreen) {
      ctx.strokeStyle = P.ringNext; ctx.lineWidth = 2.2;
      ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.restore();
      text(ctx, dist + ' m', pt.x, pt.y + 30, 13, P.ringNext, 'center', 800);
    } else {
      // Edge arrow pointing toward the target.
      var bearing = Math.atan2(target.x - p.x, -(target.z - p.z));
      var rel = EW.wrapAngle(bearing - p.heading);
      var ax = W / 2 + Math.sin(rel) * W * 0.36;
      var ay = H * 0.42 - Math.cos(rel) * H * 0.24;
      ax = EW.clamp(ax, 70, W - 70); ay = EW.clamp(ay, 110, H - 110);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
      ctx.fillStyle = P.ringNext;
      ctx.beginPath();
      ctx.moveTo(0, -17); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      text(ctx, dist + ' m', ax, ay + 30, 13, P.ringNext, 'center', 800);
    }
  }

  function drawWarnings(ctx, W, H, state) {
    var p = state.plane;
    var warnings = [];
    if (p.stalled) warnings.push(['STALL — NOSE DOWN, ADD POWER', P.bad]);
    if (p.fuel < 22 && p.fuel > 0) warnings.push(['LOW FUEL', P.warn]);
    if (p.fuel <= 0 && !p.onGround) warnings.push(['ENGINE OUT — GLIDE HOME', P.bad]);
    if (p.hull < 40) warnings.push(['HULL CRITICAL', P.bad]);
    if (!p.gear && EW.flight.aglFeet(p) < 320 && p.vy < -2 && !p.onGround) {
      warnings.push(['GEAR UP — PRESS G', P.warn]);
    }
    for (var i = 0; i < warnings.length; i++) {
      if ((state.time * 2.2 + i) % 1 > 0.78 && warnings[i][1] === P.bad) continue;
      var w = 340;
      panel(ctx, W / 2 - w / 2, H * 0.155 + i * 40, w, 34);
      text(ctx, warnings[i][0], W / 2, H * 0.155 + i * 40 + 23, 16, warnings[i][1], 'center', 800);
    }
  }

  // ---- Mission board (start screen) ---------------------------------------
  function drawMenu(ctx, W, H, state) {
    ctx.fillStyle = 'rgba(10,12,30,0.34)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, EW.TITLE, W / 2, H * 0.145, Math.min(64, W * 0.075), '#fff3e0', 'center', 900);
    text(ctx, EW.SUBTITLE, W / 2, H * 0.145 + 30, 17, P.accent, 'center', 700);
    state.buttons = [];
    var cardW = Math.min(206, (W - 90) / 4), cardH = 168;
    var totalW = cardW * 4 + 42, x0 = W / 2 - totalW / 2, y0 = H * 0.27;
    for (var i = 0; i < EW.MISSIONS.length; i++) {
      var card = EW.MISSIONS[i];
      var x = x0 + i * (cardW + 14);
      var selected = state.selected === i;
      ctx.fillStyle = selected ? 'rgba(90,44,30,0.88)' : 'rgba(10,18,36,0.82)';
      ctx.strokeStyle = selected ? P.accent : P.panelLine;
      ctx.lineWidth = selected ? 3 : 1.4;
      roundRectPath(ctx, x, y0, cardW, cardH, 12); ctx.fill(); ctx.stroke();
      text(ctx, String(i + 1), x + 16, y0 + 32, 22, P.accent, 'left', 900);
      text(ctx, card.tag, x + cardW - 12, y0 + 28, 10.5, P.hudDim, 'right', 800);
      wrapText(ctx, card.name, x + 14, y0 + 60, cardW - 26, 18, '#fff3e0');
      wrapText(ctx, card.brief, x + 14, y0 + 104, cardW - 26, 12.5, P.hud);
      if (state.best[i]) {
        text(ctx, 'BEST ' + state.best[i], x + 14, y0 + cardH - 12, 11, P.good, 'left', 800);
      }
      state.buttons.push({ x: x, y: y0, w: cardW, h: cardH, action: 'mission', index: i });
    }
    // Launch button.
    var bw = 300, bx = W / 2 - bw / 2, by = y0 + cardH + 22;
    ctx.fillStyle = '#e8552f';
    roundRectPath(ctx, bx, by, bw, 50, 12); ctx.fill();
    ctx.strokeStyle = '#ffb36b'; ctx.lineWidth = 2;
    roundRectPath(ctx, bx, by, bw, 50, 12); ctx.stroke();
    text(ctx, 'TAKE OFF  (ENTER)', W / 2, by + 33, 19, '#fff8ea', 'center', 900);
    state.buttons.push({ x: bx, y: by, w: bw, h: 50, action: 'launch' });

    // Controls strip.
    var cy = by + 86;
    panel(ctx, W / 2 - 430, cy - 24, 860, 66);
    var colW = 286;
    for (var c = 0; c < EW.CONTROLS.length; c++) {
      var col = Math.floor(c / 4), row = c % 4;
      if (col > 2) break;
      var cxp = W / 2 - 414 + col * colW;
      text(ctx, EW.CONTROLS[c][0], cxp, cy + row * 16, 11.5, P.accent, 'left', 800);
      text(ctx, EW.CONTROLS[c][1], cxp + 128, cy + row * 16, 11.5, P.hud, 'left', 600);
    }
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPause(ctx, W, H, state) {
    ctx.fillStyle = 'rgba(8,10,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 220, H * 0.3, 440, 190);
    text(ctx, 'PAUSED', W / 2, H * 0.3 + 52, 34, '#fff3e0', 'center', 900);
    text(ctx, 'P resume · R restart sortie · ESC mission board',
      W / 2, H * 0.3 + 92, 15, P.hud, 'center', 600);
    text(ctx, state.mission ? state.mission.objective : '', W / 2, H * 0.3 + 128,
      14, P.accent, 'center', 700);
  }

  // ---- Debrief -------------------------------------------------------------
  function drawDebrief(ctx, W, H, state) {
    var m = state.mission, p = state.plane;
    ctx.fillStyle = 'rgba(8,10,26,0.42)';
    ctx.fillRect(0, 0, W, H);
    var w = 520, h = 330, x = W / 2 - w / 2, y = H / 2 - h / 2;
    panel(ctx, x, y, w, h);
    text(ctx, m.success ? 'SORTIE COMPLETE' : 'SORTIE OVER', W / 2, y + 48, 15,
      m.success ? P.good : P.bad, 'center', 800);
    text(ctx, m.headline, W / 2, y + 88, 32, '#fff3e0', 'center', 900);
    // Stars.
    for (var i = 0; i < 3; i++) {
      star(ctx, W / 2 + (i - 1) * 58, y + 128, 21, i < m.stars);
    }
    wrapText(ctx, m.detail, x + 44, y + 172, w - 88, 15, P.hud);
    var rows = [
      ['Mission score', String(m.score - (m.bonus ? m.bonus.time + m.bonus.fuel + m.bonus.hull : 0))],
      ['Time ' + EW.missions.formatTime(m.time) + ' (par ' + EW.missions.formatTime(m.card.par) + ')',
        m.bonus ? '+' + m.bonus.time : '—'],
      ['Fuel left ' + Math.round(p.fuel) + '%', m.bonus ? '+' + m.bonus.fuel : '—'],
      ['Hull ' + Math.round(p.hull) + '%', m.bonus ? '+' + m.bonus.hull : '—'],
    ];
    for (i = 0; i < rows.length; i++) {
      text(ctx, rows[i][0], x + 52, y + 212 + i * 24, 14.5, P.hudDim, 'left', 600);
      text(ctx, rows[i][1], x + w - 52, y + 212 + i * 24, 14.5, P.hud, 'right', 700);
    }
    text(ctx, 'TOTAL  ' + m.score, W / 2, y + h - 52, 24, P.accent, 'center', 900);
    text(ctx, 'ENTER fly again · ESC mission board', W / 2, y + h - 22, 14, P.hud, 'center', 600);
  }
  function star(ctx, x, y, r, lit) {
    ctx.fillStyle = lit ? '#ffd166' : 'rgba(255,233,201,0.22)';
    if (lit) { ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 14; }
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r * 0.45 : r;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
  }

  EW.hud = {
    drawHud: drawHud, drawMenu: drawMenu, drawPause: drawPause,
    drawDebrief: drawDebrief, panel: panel, text: text,
  };
})();
