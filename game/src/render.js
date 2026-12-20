// Emberwing renderer — sunset sky, teal sea, polygon heightfield islands,
// runway, rings and scenery, all projected from one chase/cockpit camera.
(function () {
  'use strict';
  var P = EW.PAL;
  var cam = null; // current camera, shared with aircraft.js and hud.js

  function makeCamera(state, W, H) {
    var p = state.plane;
    var heading, pitch, roll, pos;
    if (state.mode === 'menu') {
      var a = state.time * 0.045 + 2.4;
      pos = { x: Math.sin(a) * 620, y: 265, z: Math.cos(a) * 620 };
      heading = Math.atan2(-pos.x, pos.z) + Math.PI; // look at the field
      heading = Math.atan2(0 - pos.x, -(0 - pos.z));
      pitch = -0.16; roll = 0.04;
    } else if (state.camera === 'cockpit') {
      var fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
      pos = { x: p.x + fx * 1.5, y: p.y + 2.4, z: p.z + fz * 1.5 };
      heading = p.heading; pitch = p.pitch * 0.92; roll = p.roll * 0.88;
    } else {
      var bx = Math.sin(p.heading), bz = -Math.cos(p.heading);
      pos = {
        x: p.x - bx * 36, y: p.y + 12.5 - Math.sin(p.pitch) * 14,
        z: p.z - bz * 36,
      };
      var ground = Math.max(EW.world.terrainHeight(pos.x, pos.z), 0);
      if (pos.y < ground + 4) pos.y = ground + 4;
      heading = p.heading; pitch = p.pitch * 0.52 - 0.075; roll = p.roll * 0.42;
    }
    var cp = Math.cos(pitch);
    var fwd = { x: Math.sin(heading) * cp, y: Math.sin(pitch), z: -Math.cos(heading) * cp };
    var right0 = { x: Math.cos(heading), y: 0, z: Math.sin(heading) };
    var up0 = cross(right0, fwd);
    var cr = Math.cos(roll), sr = Math.sin(roll);
    var right = {
      x: right0.x * cr + up0.x * sr, y: right0.y * cr + up0.y * sr,
      z: right0.z * cr + up0.z * sr,
    };
    var up = {
      x: up0.x * cr - right0.x * sr, y: up0.y * cr - right0.y * sr,
      z: up0.z * cr - right0.z * sr,
    };
    return {
      pos: pos, fwd: fwd, right: right, up: up, heading: heading,
      pitch: pitch, roll: roll, cx: W / 2, cy: H * 0.47,
      focal: H * 1.18, W: W, H: H,
    };
  }
  function cross(a, b) {
    return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
  }

  // World point -> screen. Returns null behind the camera.
  function project(x, y, z) {
    var dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
    var cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (cz < 3) return null;
    var cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    var cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    return {
      x: cam.cx + cx / cz * cam.focal,
      y: cam.cy - cy / cz * cam.focal,
      z: cz, s: cam.focal / cz,
    };
  }
  // Direction (for sun / horizon) -> screen, no translation.
  function projectDir(dx, dy, dz) {
    var cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (cz < 0.02) return null;
    var cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    var cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    return { x: cam.cx + cx / cz * cam.focal, y: cam.cy - cy / cz * cam.focal, z: cz };
  }

  function drawSkyAndSea(ctx, state) {
    var W = cam.W, H = cam.H;
    var horizonDir = { x: Math.sin(cam.heading), y: 0, z: -Math.cos(cam.heading) };
    var hp = projectDir(horizonDir.x, 0, horizonDir.z);
    var horizonY = hp ? EW.clamp(hp.y, -H * 0.4, H * 1.2) : H * 0.5;

    var sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
    sky.addColorStop(0, P.skyTop); sky.addColorStop(0.45, P.skyMid);
    sky.addColorStop(0.78, P.skyLow); sky.addColorStop(1, P.horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, Math.max(horizonY, 0));

    // Early stars in the indigo.
    ctx.fillStyle = 'rgba(255,244,220,0.8)';
    for (var i = 0; i < 90; i++) {
      var sx = EW.hash2(i, 71) * W, sy = EW.hash2(i, 73) * horizonY * 0.55;
      var tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 0.7 + i));
      ctx.globalAlpha = tw * (1 - sy / Math.max(1, horizonY));
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;

    // The setting sun, west-northwest, with a layered glow.
    var sun = projectDir(-0.64, 0.15, -0.62);
    if (sun) {
      var glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, H * 0.62);
      glow.addColorStop(0, P.sunGlow + '0.85)');
      glow.addColorStop(0.25, P.sunGlow + '0.38)');
      glow.addColorStop(1, P.sunGlow + '0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, H * 0.052, 0, Math.PI * 2);
      ctx.fillStyle = P.sunCore; ctx.fill();
    }

    // Sea below the horizon, warming toward the sun path.
    var sea = ctx.createLinearGradient(0, horizonY, 0, H);
    sea.addColorStop(0, '#7a5a6e'); sea.addColorStop(0.18, P.seaMid);
    sea.addColorStop(1, P.seaDeep);
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, W, H - horizonY);
    drawSeaGlints(ctx, state);
    return horizonY;
  }

  function drawSeaGlints(ctx, state) {
    var step = 95;
    var gx0 = Math.floor((cam.pos.x - 1500) / step), gx1 = gx0 + 32;
    var gz0 = Math.floor((cam.pos.z - 1500) / step), gz1 = gz0 + 32;
    ctx.lineWidth = 1.6;
    for (var gx = gx0; gx <= gx1; gx++) {
      for (var gz = gz0; gz <= gz1; gz++) {
        var h = EW.hash2(gx * 7, gz * 7);
        if (h > 0.4) continue;
        var x = gx * step + h * 60, z = gz * step + EW.hash2(gz, gx) * 60;
        if (EW.world.terrainHeight(x, z) > 1) continue;
        var pt = project(x, 0, z);
        if (!pt || pt.x < -40 || pt.x > cam.W + 40 || pt.y > cam.H + 10) continue;
        var w = EW.clamp(pt.s * (10 + h * 26), 2, 46);
        var shimmer = 0.25 + 0.55 * Math.abs(Math.sin(state.time * 1.6 + h * 40));
        ctx.strokeStyle = P.seaGlint + (shimmer * EW.clamp(pt.s * 2.2, 0.15, 0.8)) + ')';
        ctx.beginPath(); ctx.moveTo(pt.x - w / 2, pt.y); ctx.lineTo(pt.x + w / 2, pt.y); ctx.stroke();
      }
    }
  }

  // One heightfield pass. Far pass = distant island silhouettes; near pass
  // is the ground you fly over. Quads are painter-sorted far to near.
  function drawTerrainPass(ctx, step, radius, minH, minDist) {
    var gx0 = Math.floor((cam.pos.x - radius) / step);
    var gz0 = Math.floor((cam.pos.z - radius) / step);
    var n = Math.ceil(radius * 2 / step);
    var heights = [];
    var ix, iz;
    for (iz = 0; iz <= n; iz++) {
      heights.push([]);
      for (ix = 0; ix <= n; ix++) {
        heights[iz].push(EW.world.terrainHeight((gx0 + ix) * step, (gz0 + iz) * step));
      }
    }
    var quads = [];
    for (iz = 0; iz < n; iz++) {
      for (ix = 0; ix < n; ix++) {
        var h00 = heights[iz][ix], h10 = heights[iz][ix + 1];
        var h01 = heights[iz + 1][ix], h11 = heights[iz + 1][ix + 1];
        var hAvg = (h00 + h10 + h01 + h11) / 4;
        if (hAvg < minH) continue;
        var x0 = (gx0 + ix) * step, z0 = (gz0 + iz) * step;
        var cxw = x0 + step / 2, czw = z0 + step / 2;
        var dx = cxw - cam.pos.x, dz = czw - cam.pos.z;
        var dist2 = dx * dx + dz * dz;
        if (dist2 > radius * radius) continue;
        if (minDist && dist2 < minDist * minDist) continue;
        var corners = [
          project(x0, h00, z0), project(x0 + step, h10, z0),
          project(x0 + step, h11, z0 + step), project(x0, h01, z0 + step),
        ];
        if (!corners[0] || !corners[1] || !corners[2] || !corners[3]) continue;
        var depth = (corners[0].z + corners[2].z) / 2;
        var slope = (Math.abs(h10 - h00) + Math.abs(h01 - h00)) / step;
        quads.push({
          c: corners, depth: depth, x: cxw, z: czw, h: hAvg, slope: slope,
          sunFace: EW.clamp(((h00 + h01) - (h10 + h11)) / step, -1.4, 1.4),
        });
      }
    }
    quads.sort(function (a, b) { return b.depth - a.depth; });
    for (var i = 0; i < quads.length; i++) {
      var q = quads[i];
      var col = EW.world.groundColor(q.x, q.z, q.h, q.slope);
      var light = 0.93 + q.sunFace * 0.2; // west sun rakes the slopes
      col = [col[0] * light, col[1] * light, col[2] * light];
      var fogT = EW.clamp((q.depth - 900) / 3400, 0, 0.82);
      if (fogT > 0) col = EW.mixRgb(col, P.fog, fogT);
      ctx.fillStyle = EW.rgb(col);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(q.c[0].x, q.c[0].y);
      ctx.lineTo(q.c[1].x, q.c[1].y);
      ctx.lineTo(q.c[2].x, q.c[2].y);
      ctx.lineTo(q.c[3].x, q.c[3].y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  function poly(ctx, pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fill();
  }
  function groundQuad(ctx, x, z, w, l, y, fill) {
    var pts = [
      project(x - w / 2, y, z - l / 2), project(x + w / 2, y, z - l / 2),
      project(x + w / 2, y, z + l / 2), project(x - w / 2, y, z + l / 2),
    ];
    if (pts.indexOf(null) >= 0) return null;
    poly(ctx, pts, fill);
    return pts;
  }

  function drawRunway(ctx, state) {
    var R = EW.world.RUNWAY, y = R.height + 0.35;
    // Apron and strip.
    groundQuad(ctx, R.x + 62, R.z + 40, 95, 210, y - 0.1, '#5d5a63');
    groundQuad(ctx, R.x, R.z, R.width + 10, R.length + 26, y, '#3c3f4a');
    groundQuad(ctx, R.x, R.z, R.width, R.length, y + 0.12, '#464a57');
    // Amber touchdown zone (the precision-landing target).
    groundQuad(ctx, R.x, R.touchdownZ, R.width - 4, 130, y + 0.22, 'rgba(255,176,66,0.34)');
    // Edge lines, centreline dashes, threshold piano keys.
    groundQuad(ctx, R.x - R.width / 2 + 1.2, R.z, 1.4, R.length, y + 0.3, '#f5eedd');
    groundQuad(ctx, R.x + R.width / 2 - 1.2, R.z, 1.4, R.length, y + 0.3, '#f5eedd');
    for (var z = -R.length / 2 + 34; z < R.length / 2 - 20; z += 52) {
      groundQuad(ctx, R.x, z, 1.8, 26, y + 0.3, '#fdf6e3');
    }
    for (var k = -2; k <= 2; k++) {
      groundQuad(ctx, R.x + k * 6.4, -R.length / 2 + 16, 3.4, 26, y + 0.3, '#fdf6e3');
      groundQuad(ctx, R.x + k * 6.4, R.length / 2 - 16, 3.4, 26, y + 0.3, '#fdf6e3');
    }
    // Runway numbers, sized by distance.
    var numPt = project(R.x, y, R.length / 2 - 62);
    if (numPt && numPt.s > 0.35) {
      ctx.save();
      ctx.translate(numPt.x, numPt.y);
      ctx.font = '700 ' + Math.round(30 * numPt.s) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(253,246,227,0.92)';
      ctx.fillText('36', 0, 0);
      ctx.restore();
    }
    // Edge lights glowing in the dusk + PAPI glide lights.
    for (var lz = -R.length / 2; lz <= R.length / 2; lz += 56) {
      glowDot(ctx, project(R.x - R.width / 2 - 3, y + 1, lz), '#ffd98a');
      glowDot(ctx, project(R.x + R.width / 2 + 3, y + 1, lz), '#ffd98a');
    }
    var glide = state.plane.y - R.height;
    for (var pi = 0; pi < 4; pi++) {
      var white = glide > 55 + pi * 26;
      glowDot(ctx, project(R.x - R.width / 2 - 12 - pi * 5, y + 1.4, R.touchdownZ), white ? '#ffffff' : '#ff5040');
    }
    // Hangar with a lit doorway.
    drawBox(ctx, 108, R.z - 150, 52, 40, 20, '#7a4a3a', '#54332a');
    var door = project(84, y + 8, R.z - 150);
    if (door) glowDot(ctx, door, '#ffcf8a', 3.2);
  }

  function glowDot(ctx, pt, color, scale) {
    if (!pt) return;
    var r = EW.clamp(pt.s * (scale || 2.2), 1.2, 7);
    var g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 3.2);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }

  // Axis-aligned building: two walls and a roof, sun-warmed.
  function drawBox(ctx, x, z, w, d, h, wall, roof) {
    var y0 = EW.world.terrainHeight(x, z);
    var c = [
      project(x - w / 2, y0, z - d / 2), project(x + w / 2, y0, z - d / 2),
      project(x + w / 2, y0, z + d / 2), project(x - w / 2, y0, z + d / 2),
      project(x - w / 2, y0 + h, z - d / 2), project(x + w / 2, y0 + h, z - d / 2),
      project(x + w / 2, y0 + h, z + d / 2), project(x - w / 2, y0 + h, z + d / 2),
    ];
    if (c.indexOf(null) >= 0) return;
    poly(ctx, [c[3], c[2], c[6], c[7]], wall);
    poly(ctx, [c[1], c[2], c[6], c[5]], shade(wall, 0.72));
    poly(ctx, [c[4], c[5], c[6], c[7]], roof);
    // Lit windows.
    var win = project(x, y0 + h * 0.55, z + d / 2 + 0.2);
    if (win && win.s > 0.25) glowDot(ctx, win, '#ffcf8a', 1.7);
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    return EW.rgb([(n >> 16 & 255) * f, (n >> 8 & 255) * f, (n & 255) * f]);
  }

  function drawTree(ctx, t, time) {
    var base = project(t.x, t.y, t.z);
    var top = project(t.x + t.lean * 6, t.y + t.size, t.z);
    if (!base || !top) return;
    var s = base.s;
    if (t.palm) {
      ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = Math.max(1, 2.4 * s);
      ctx.beginPath(); ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + t.lean * 14 * s, (base.y + top.y) / 2, top.x, top.y);
      ctx.stroke();
      ctx.strokeStyle = '#2f7d4f'; ctx.lineWidth = Math.max(1, 2 * s);
      for (var i = 0; i < 6; i++) {
        var a = i / 6 * Math.PI * 2 + t.lean;
        var sway = Math.sin(time * 1.3 + t.x * 0.05 + i) * 2 * s;
        ctx.beginPath(); ctx.moveTo(top.x, top.y);
        ctx.quadraticCurveTo(top.x + Math.cos(a) * 10 * s, top.y - 6 * s,
          top.x + Math.cos(a) * 16 * s, top.y + 4 * s + sway);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#5a3d28'; ctx.lineWidth = Math.max(1, 2.6 * s);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      for (var layer = 0; layer < 3; layer++) {
        var ly = EW.lerp(base.y, top.y, 0.28 + layer * 0.26);
        var lw = (17 - layer * 4.5) * s;
        poly(ctx, [
          { x: top.x - lw, y: ly }, { x: top.x + lw, y: ly },
          { x: top.x, y: ly - t.size * 0.42 * s },
        ], layer === 1 ? '#27684a' : '#1f5c40');
      }
    }
  }

  function drawLighthouse(ctx, state) {
    var L = EW.world.LIGHTHOUSE;
    var y0 = EW.world.terrainHeight(L.x, L.z);
    var base = project(L.x, y0, L.z), top = project(L.x, y0 + 58, L.z);
    if (!base || !top) return;
    var w0 = 13 * base.s, w1 = 8 * top.s;
    for (var i = 0; i < 4; i++) {
      var t0 = i / 4, t1 = (i + 1) / 4;
      poly(ctx, [
        { x: EW.lerp(base.x - w0, top.x - w1, t0), y: EW.lerp(base.y, top.y, t0) },
        { x: EW.lerp(base.x + w0, top.x + w1, t0), y: EW.lerp(base.y, top.y, t0) },
        { x: EW.lerp(base.x + w0, top.x + w1, t1), y: EW.lerp(base.y, top.y, t1) },
        { x: EW.lerp(base.x - w0, top.x - w1, t1), y: EW.lerp(base.y, top.y, t1) },
      ], i % 2 ? '#e8552f' : '#f4ead8');
    }
    // Rotating beam.
    var beamA = state.time * 0.55;
    var tip = project(L.x + Math.sin(beamA) * 420, y0 + 52, L.z - Math.cos(beamA) * 420);
    if (tip) {
      var g = ctx.createLinearGradient(top.x, top.y, tip.x, tip.y);
      g.addColorStop(0, 'rgba(255,236,180,0.5)'); g.addColorStop(1, 'rgba(255,236,180,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(tip.x, tip.y - 16 * tip.s); ctx.lineTo(tip.x, tip.y + 16 * tip.s);
      ctx.closePath(); ctx.fill();
    }
    glowDot(ctx, top, '#ffe9a8', 3.4);
  }

  function drawBeaconCamp(ctx, state) {
    var m = state.mission;
    if (!m || m.card.id !== 'cargo') return;
    var t = m.target;
    // Pulsing drop circle + light pillar so the goal reads from altitude.
    var pulse = 1 + Math.sin(state.time * 3.2) * 0.06;
    ctx.strokeStyle = 'rgba(255,209,102,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var i = 0; i <= 36; i++) {
      var a = i / 36 * Math.PI * 2;
      var pt = project(t.x + Math.cos(a) * t.r * pulse, t.y + 1.2, t.z + Math.sin(a) * t.r * pulse);
      if (!pt) continue;
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    var base = project(t.x, t.y, t.z), top = project(t.x, t.y + 190, t.z);
    if (base && top) {
      var g = ctx.createLinearGradient(0, top.y, 0, base.y);
      g.addColorStop(0, 'rgba(255,209,102,0)'); g.addColorStop(1, 'rgba(255,209,102,0.34)');
      ctx.fillStyle = g;
      var w = Math.max(3, 15 * base.s);
      ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
    }
    // Tents and supply stacks.
    drawBox(ctx, t.x - 34, t.z + 26, 22, 18, 11, '#c96f3b', '#8a4526');
    drawBox(ctx, t.x + 30, t.z + 34, 18, 16, 9, '#2e6f79', '#1f4c54');
    drawBox(ctx, t.x + 8, t.z - 30, 14, 14, 8, '#e8be80', '#a87f4e');
    glowDot(ctx, project(t.x, t.y + 16, t.z), '#ffd166', 3);
  }

  function drawRing(ctx, r, isNext, state) {
    var pts = [];
    var rx = Math.cos(r.heading), rz = Math.sin(r.heading);
    for (var i = 0; i <= 30; i++) {
      var a = i / 30 * Math.PI * 2;
      var pt = project(r.x + rx * Math.cos(a) * r.r, r.y + Math.sin(a) * r.r,
        r.z + rz * Math.cos(a) * r.r);
      if (!pt) return;
      pts.push(pt);
    }
    var centre = project(r.x, r.y, r.z);
    var pulse = isNext ? 1 + Math.sin(state.time * 4.2) * 0.16 : 1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = r.done ? 'rgba(127,232,168,0.4)'
      : isNext ? 'rgba(255,170,60,' + (0.4 * pulse) + ')' : 'rgba(89,227,208,0.32)';
    ctx.lineWidth = EW.clamp(11 * centre.s * pulse, 2, 20);
    strokePath(ctx, pts);
    ctx.strokeStyle = r.done ? 'rgba(127,232,168,0.75)'
      : isNext ? P.ringNext : P.ringLater;
    ctx.lineWidth = EW.clamp(4.6 * centre.s * pulse, 1.4, 9);
    strokePath(ctx, pts);
    // Chevrons on the next ring point the way through.
    if (isNext) {
      ctx.fillStyle = P.ringNext;
      for (var k = 0; k < 4; k++) {
        var a2 = k * Math.PI / 2 + state.time * 0.9;
        var px = centre.x + Math.cos(a2) * r.r * centre.s * 0.78;
        var py = centre.y + Math.sin(a2) * r.r * centre.s * 0.78;
        var sz = EW.clamp(9 * centre.s, 3, 15);
        ctx.save(); ctx.translate(px, py); ctx.rotate(a2 + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.75, sz * 0.6); ctx.lineTo(-sz * 0.75, sz * 0.6);
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
      glowDot(ctx, centre, '#ffd166', 2.4);
    }
  }
  function strokePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  function drawCloud(ctx, c, state) {
    var drift = (state.time * 7) % 6800;
    var x = c.x + drift; if (x > 3400) x -= 6800;
    var pt = project(x, c.y, c.z);
    if (!pt || pt.z > 4200) return;
    var w = c.r * pt.s, h = w * 0.3;
    if (w < 14) return;
    var fog = EW.clamp((pt.z - 900) / 3300, 0, 0.75);
    for (var i = 0; i < 5; i++) {
      var ox = (EW.hash2(c.seed, i) - 0.5) * w * 1.15;
      var oy = (EW.hash2(i, c.seed) - 0.5) * h * 0.8;
      var rw = w * (0.34 + EW.hash2(c.seed + i, 3) * 0.3);
      var grad = ctx.createRadialGradient(pt.x + ox, pt.y + oy - rw * 0.22, 2,
        pt.x + ox, pt.y + oy, rw);
      grad.addColorStop(0, 'rgba(255,214,190,' + (0.62 - fog * 0.38) + ')');
      grad.addColorStop(0.65, 'rgba(240,150,150,' + (0.4 - fog * 0.26) + ')');
      grad.addColorStop(1, 'rgba(200,110,140,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(pt.x + ox, pt.y + oy, rw, rw * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCrate(ctx, c) {
    var pt = project(c.x, c.y, c.z);
    if (!pt) return;
    var s = EW.clamp(pt.s, 0.2, 3);
    if (c.chute && !c.landed) {
      ctx.strokeStyle = 'rgba(244,234,216,0.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pt.x - 15 * s, pt.y - 20 * s);
      ctx.lineTo(pt.x, pt.y - 4 * s);
      ctx.lineTo(pt.x + 15 * s, pt.y - 20 * s);
      ctx.stroke();
      ctx.fillStyle = '#e8552f';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y - 21 * s, 17 * s, 8 * s, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4ead8';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y - 21 * s, 7 * s, 8 * s, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#a87f4e';
    ctx.fillRect(pt.x - 7 * s, pt.y - 6 * s, 14 * s, 12 * s);
    ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 1.6;
    ctx.strokeRect(pt.x - 7 * s, pt.y - 6 * s, 14 * s, 12 * s);
    ctx.beginPath();
    ctx.moveTo(pt.x - 7 * s, pt.y); ctx.lineTo(pt.x + 7 * s, pt.y);
    ctx.stroke();
  }

  function drawPlaneShadow(ctx, state) {
    var p = state.plane;
    var g = Math.max(EW.world.terrainHeight(p.x, p.z), 0);
    var agl = p.y - g;
    if (agl > 330) return;
    var pt = project(p.x + agl * 0.35, g + 0.6, p.z + agl * 0.12); // sun throws it east
    if (!pt) return;
    var w = EW.clamp(21 * pt.s, 3, 58);
    ctx.fillStyle = 'rgba(8,10,24,' + EW.clamp(0.34 - agl / 1100, 0.05, 0.34) + ')';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, w, w * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(ctx, state) {
    for (var i = 0; i < state.particles.length; i++) {
      var pt0 = state.particles[i];
      var pt = project(pt0.x, pt0.y, pt0.z);
      if (!pt) continue;
      var a = EW.clamp(pt0.life / pt0.maxLife, 0, 1);
      ctx.fillStyle = pt0.color;
      ctx.globalAlpha = a * 0.9;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, EW.clamp(pt0.size * pt.s, 1, 26), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Ambient ember motes drifting in the sunset air.
    ctx.fillStyle = 'rgba(255,176,102,0.75)';
    for (var k = 0; k < 42; k++) {
      var mx = cam.pos.x + (EW.hash2(k, 91) - 0.5) * 420;
      var mz = cam.pos.z + (EW.hash2(k, 93) - 0.5) * 420;
      var my = cam.pos.y + (EW.hash2(k, 97) - 0.5) * 130 +
        Math.sin(state.time * 0.9 + k) * 5;
      var mp = project(mx, my, mz);
      if (!mp) continue;
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(state.time + k * 1.7));
      ctx.beginPath(); ctx.arc(mp.x, mp.y, EW.clamp(1.7 * mp.s, 0.8, 3.4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Full world frame. Aircraft and HUD are drawn by their own modules after.
  function drawWorld(ctx, W, H, state) {
    cam = makeCamera(state, W, H);
    drawSkyAndSea(ctx, state);
    drawTerrainPass(ctx, 235, 3950, 2, 1420); // distant isles
    drawTerrainPass(ctx, 47, 1520, -7);      // the ground beneath you
    drawRunway(ctx, state);
    drawBeaconCamp(ctx, state);

    // Depth-sorted scenery: clouds, trees, houses, lighthouse, rings, crates.
    var items = [];
    var i, pt;
    for (i = 0; i < EW.world.CLOUDS.length; i++) {
      var c = EW.world.CLOUDS[i];
      pt = project(c.x, c.y, c.z);
      if (pt) items.push({ z: pt.z, kind: 'cloud', ref: c });
    }
    var step = 58;
    var gx0 = Math.floor((cam.pos.x - 1150) / step), gz0 = Math.floor((cam.pos.z - 1150) / step);
    for (var gx = gx0; gx < gx0 + 40; gx++) {
      for (var gz = gz0; gz < gz0 + 40; gz++) {
        var tree = EW.world.treeAt(gx, gz);
        if (!tree) continue;
        pt = project(tree.x, tree.y, tree.z);
        if (pt && pt.z < 1250) items.push({ z: pt.z, kind: 'tree', ref: tree });
      }
    }
    for (i = 0; i < EW.world.HOUSES.length; i++) {
      var house = EW.world.HOUSES[i];
      pt = project(house.x, 30, house.z);
      if (pt) items.push({ z: pt.z, kind: 'house', ref: house });
    }
    pt = project(EW.world.LIGHTHOUSE.x, 60, EW.world.LIGHTHOUSE.z);
    if (pt) items.push({ z: pt.z, kind: 'lighthouse', ref: null });
    var m = state.mission;
    if (m) {
      for (i = 0; i < m.rings.length; i++) {
        pt = project(m.rings[i].x, m.rings[i].y, m.rings[i].z);
        if (pt) items.push({ z: pt.z, kind: 'ring', ref: m.rings[i], at: i });
      }
      for (i = 0; i < m.crates.length; i++) {
        pt = project(m.crates[i].x, m.crates[i].y, m.crates[i].z);
        if (pt) items.push({ z: pt.z, kind: 'crate', ref: m.crates[i] });
      }
    }
    items.sort(function (a, b) { return b.z - a.z; });
    var houseWalls = ['#d9c39a', '#c47a52', '#7fa8a0'];
    var houseRoofs = ['#8a4526', '#6e3a4a', '#54332a'];
    for (i = 0; i < items.length; i++) {
      var item = items[i];
      if (item.kind === 'cloud') drawCloud(ctx, item.ref, state);
      else if (item.kind === 'tree') drawTree(ctx, item.ref, state.time);
      else if (item.kind === 'house') {
        drawBox(ctx, item.ref.x, item.ref.z, item.ref.w, item.ref.d, item.ref.h,
          houseWalls[item.ref.hue], houseRoofs[item.ref.hue]);
      } else if (item.kind === 'lighthouse') drawLighthouse(ctx, state);
      else if (item.kind === 'ring') drawRing(ctx, item.ref, m && item.at === m.ringAt, state);
      else if (item.kind === 'crate') drawCrate(ctx, item.ref);
    }

    drawPlaneShadow(ctx, state);
    drawParticles(ctx, state);
  }

  EW.render = {
    drawWorld: drawWorld, project: project, projectDir: projectDir,
    getCam: function () { return cam; }, glowDot: glowDot,
  };
})();
