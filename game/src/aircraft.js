// Emberwing aircraft — the chase-view plane (drawn, banked, lit) and the
// cockpit with six lit gauges, warning lamps, yoke and throttle quadrant.
(function () {
  'use strict';
  var P = EW.PAL;

  // Chase view: the Emberwing from behind-above, wings flexing with bank,
  // ailerons deflecting, prop a translucent disc, nav lights blinking.
  function drawChasePlane(ctx, W, H, state) {
    var p = state.plane;
    var cx = W / 2, cy = H * 0.625 - Math.sin(p.pitch) * H * 0.1;
    var s = Math.min(W, H) / 500; // plane scale
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.roll * 0.62);
    ctx.scale(s, s);

    // Ember exhaust trail.
    if (p.throttle > 0.25 && !p.onGround) {
      for (var i = 0; i < 7; i++) {
        var t = i / 7;
        ctx.fillStyle = 'rgba(255,' + Math.round(150 - t * 60) + ',70,' +
          (0.34 * (1 - t) * p.throttle) + ')';
        ctx.beginPath();
        ctx.ellipse((Math.sin(state.time * 22 + i * 2.1) * 4), 34 + i * 13,
          7 - t * 4, 11 - t * 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Main wing: teal with ember tips, slight dihedral, ailerons.
    var flex = Math.abs(Math.sin(p.roll)) * 9;
    wing(ctx, -1, flex, p.aileron);
    wing(ctx, 1, flex, p.aileron);
    // Tailplane and fin.
    ctx.fillStyle = P.planeWing;
    ctx.beginPath();
    ctx.moveTo(-64, 62); ctx.lineTo(-15, 46); ctx.lineTo(15, 46); ctx.lineTo(64, 62);
    ctx.lineTo(56, 74); ctx.lineTo(-56, 74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.planeStripe;
    ctx.beginPath();
    ctx.moveTo(-5, 64); ctx.lineTo(-1, -2); ctx.lineTo(8, -2); ctx.lineTo(8, 64);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('EW', 1.5, 30);

    // Fuselage: cream, tapered, ember cheatline.
    var body = ctx.createLinearGradient(-20, 0, 20, 0);
    body.addColorStop(0, '#c9b896'); body.addColorStop(0.42, P.planeBody);
    body.addColorStop(0.72, '#fff8ea'); body.addColorStop(1, '#b39a72');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -92);
    ctx.bezierCurveTo(10, -78, 15, -44, 17, -6);
    ctx.bezierCurveTo(19, 30, 15, 58, 0, 66);
    ctx.bezierCurveTo(-15, 58, -19, 30, -17, -6);
    ctx.bezierCurveTo(-15, -44, -10, -78, 0, -92);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.planeStripe;
    ctx.beginPath();
    ctx.moveTo(-16.5, -6); ctx.lineTo(16.5, -6); ctx.lineTo(15, 8); ctx.lineTo(-15, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a3a28';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('EW-01', 0, 38);

    // Canopy with a sunset glint.
    var canopy = ctx.createLinearGradient(-11, -58, 11, -18);
    canopy.addColorStop(0, '#2b3a5e'); canopy.addColorStop(0.55, '#5a7aa8');
    canopy.addColorStop(1, '#ffb36b');
    ctx.fillStyle = canopy;
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.bezierCurveTo(9, -62, 11, -42, 8, -28);
    ctx.lineTo(-8, -28);
    ctx.bezierCurveTo(-11, -42, -9, -62, 0, -70);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,196,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-5, -62); ctx.quadraticCurveTo(-2, -48, -3, -34); ctx.stroke();

    // Nose, spinner and blurred prop disc.
    ctx.fillStyle = '#8a4526';
    ctx.beginPath(); ctx.ellipse(0, -84, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(30,26,34,0.30)';
    ctx.beginPath(); ctx.ellipse(0, -92, 58, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -92, 58, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(24,20,28,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    var pa = p.propAngle;
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa) * -54, -92 + Math.sin(pa) * -11);
    ctx.lineTo(Math.cos(pa) * 54, -92 + Math.sin(pa) * 11);
    ctx.stroke();

    // Landing gear legs and wheels when down.
    if (p.gearAnim > 0.05) {
      ctx.strokeStyle = '#3c3f4a'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-30, 6); ctx.lineTo(-38, 30 + p.gearAnim * 8);
      ctx.moveTo(30, 6); ctx.lineTo(38, 30 + p.gearAnim * 8);
      ctx.stroke();
      ctx.fillStyle = '#1c1e26';
      ctx.beginPath(); ctx.ellipse(-39, 40 + p.gearAnim * 8, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(39, 40 + p.gearAnim * 8, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Navigation lights: red port, green starboard, white tail strobe.
    var blink = (state.time % 1.1) < 0.09;
    navLight(ctx, -174, -2 - flex, '#ff4040');
    navLight(ctx, 174, -2 - flex, '#40ff80');
    if (blink) navLight(ctx, 0, 63, '#ffffff');
    ctx.restore();
  }

  function wing(ctx, side, flex, aileron) {
    var tipX = side * 178, tipY = -4 - flex;
    var grad = ctx.createLinearGradient(0, 0, tipX, 0);
    grad.addColorStop(0, '#3d8a96'); grad.addColorStop(0.8, EW.PAL.planeWing);
    grad.addColorStop(1, EW.PAL.planeStripe);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 10, -26);
    ctx.lineTo(tipX, tipY - 9);
    ctx.lineTo(tipX - side * 4, tipY + 12);
    ctx.lineTo(side * 12, 20);
    ctx.closePath(); ctx.fill();
    // Aileron, deflected by the stick.
    var defl = aileron * side * 7;
    ctx.fillStyle = 'rgba(16,40,48,0.55)';
    ctx.beginPath();
    ctx.moveTo(side * 104, 8 + defl * 0.4);
    ctx.lineTo(side * 170, tipY + 10 + defl);
    ctx.lineTo(side * 168, tipY + 16 + defl);
    ctx.lineTo(side * 96, 15 + defl * 0.4);
    ctx.closePath(); ctx.fill();
    // Roundel.
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath(); ctx.ellipse(side * 122, -2 - flex * 0.6, 15, 8, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e6f79';
    ctx.beginPath(); ctx.ellipse(side * 122, -2 - flex * 0.6, 10, 5.4, side * -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = EW.PAL.planeStripe;
    ctx.beginPath(); ctx.ellipse(side * 122, -2 - flex * 0.6, 4.6, 2.6, side * -0.06, 0, Math.PI * 2); ctx.fill();
  }
  function navLight(ctx, x, y, color) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, 15);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
  }

  // ---- Cockpit ------------------------------------------------------------
  function drawCockpit(ctx, W, H, state) {
    var p = state.plane;
    // Nose cowl and prop arc below the windscreen.
    ctx.fillStyle = '#6e3a2a';
    ctx.beginPath();
    ctx.moveTo(W * 0.36, H * 0.66);
    ctx.quadraticCurveTo(W * 0.5, H * 0.575, W * 0.64, H * 0.66);
    ctx.lineTo(W * 0.68, H * 0.78); ctx.lineTo(W * 0.32, H * 0.78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,179,107,0.85)';
    ctx.fillRect(W * 0.475, H * 0.6, W * 0.05, 3);
    ctx.strokeStyle = 'rgba(24,20,28,0.4)'; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.615, W * 0.21, H * 0.16, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Windscreen pillars and glareshield.
    ctx.fillStyle = '#171c2c';
    pillar(ctx, 0, H, W * 0.055, H * 0.34, W * 0.16, H * 0.72);
    pillar(ctx, W, H, W * 0.945, H * 0.34, W * 0.84, H * 0.72);
    ctx.fillRect(0, 0, W, H * 0.035);
    var dashY = H * 0.7;
    var dash = ctx.createLinearGradient(0, dashY, 0, H);
    dash.addColorStop(0, '#232b42'); dash.addColorStop(0.16, '#141a2c');
    dash.addColorStop(1, '#0b0f1e');
    ctx.fillStyle = dash;
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, dashY + H * 0.05);
    ctx.quadraticCurveTo(W / 2, dashY - H * 0.045, W, dashY + H * 0.05);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,130,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, dashY + H * 0.05);
    ctx.quadraticCurveTo(W / 2, dashY - H * 0.045, W, dashY + H * 0.05);
    ctx.stroke();

    // Six lit gauges.
    var r = Math.min(W, H) * 0.056;
    var gy = H * 0.795, gx = W / 2;
    gaugeAirspeed(ctx, gx - r * 3.3, gy, r, state);
    gaugeHorizon(ctx, gx - r * 1.12, gy, r, state);
    gaugeAltimeter(ctx, gx + r * 1.12, gy, r, state);
    gaugeHeading(ctx, gx - r * 3.3, gy + r * 2.25, r * 0.92, state);
    gaugeVsi(ctx, gx - r * 1.12, gy + r * 2.25, r * 0.92, state);
    gaugeFuel(ctx, gx + r * 1.12, gy + r * 2.25, r * 0.92, state);

    // Warning lamps: stall, gear, fuel.
    lamp(ctx, gx + r * 3.1, gy - r * 0.55, r * 0.52, 'STALL', p.stalled, '#ff5040');
    lamp(ctx, gx + r * 3.1, gy + r * 0.75, r * 0.52, 'GEAR', p.gear, '#40e880');
    lamp(ctx, gx + r * 3.1, gy + r * 2.05, r * 0.52, 'FUEL', p.fuel < 22, '#ffb020');

    // Throttle quadrant with a lever that follows the throttle.
    var qx = W * 0.812, qy = H * 0.8, qh = H * 0.16;
    ctx.fillStyle = '#0d1222';
    roundRect(ctx, qx - 16, qy - 12, 32, qh + 26, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,130,0.45)'; ctx.stroke();
    ctx.strokeStyle = '#3c4666'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy + qh); ctx.stroke();
    var leverY = qy + qh * (1 - p.throttle);
    ctx.strokeStyle = '#c9d4ea'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(qx, qy + qh); ctx.lineTo(qx, leverY); ctx.stroke();
    ctx.fillStyle = '#e8552f';
    ctx.beginPath(); ctx.arc(qx, leverY, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.hudDim; ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('THR', qx, qy + qh + 24);

    // Yoke, turning and pushing with the stick.
    var yokeX = W * 0.345, yokeY = H * 0.965 + p.elevator * -10;
    ctx.save();
    ctx.translate(yokeX, yokeY); ctx.rotate(p.aileron * 0.55);
    ctx.strokeStyle = '#2c3550'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-52, -16); ctx.quadraticCurveTo(0, 8, 52, -16); ctx.stroke();
    ctx.strokeStyle = '#46537a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-52, -16); ctx.quadraticCurveTo(0, 8, 52, -16); ctx.stroke();
    ctx.fillStyle = '#1b2238';
    ctx.beginPath(); ctx.arc(0, 2, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.accent;
    ctx.font = '700 9px system-ui, sans-serif'; ctx.fillText('EW', 0, 5);
    ctx.restore();
  }
  function pillar(ctx, x0, y0, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineTo(x0 === 0 ? 0 : x0, y2); ctx.closePath(); ctx.fill();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function gaugeFace(ctx, x, y, r, label) {
    var g = ctx.createRadialGradient(x, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, '#2a3350'); g.addColorStop(1, '#10162a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,130,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = P.hudDim;
    ctx.font = '700 ' + Math.max(8, r * 0.3) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r * 0.62);
  }
  function needle(ctx, x, y, r, angle, color) {
    ctx.strokeStyle = color || '#ffe9c9'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(angle) * r * 0.78, y - Math.cos(angle) * r * 0.78);
    ctx.stroke();
    ctx.fillStyle = '#e8552f';
    ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, Math.PI * 2); ctx.fill();
  }
  function ticks(ctx, x, y, r, count, from, to) {
    ctx.strokeStyle = 'rgba(255,233,201,0.8)'; ctx.lineWidth = 2;
    for (var i = 0; i < count; i++) {
      var a = EW.lerp(from, to, i / (count - 1));
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(a) * r * 0.82, y - Math.cos(a) * r * 0.82);
      ctx.lineTo(x + Math.sin(a) * r * 0.95, y - Math.cos(a) * r * 0.95);
      ctx.stroke();
    }
  }
  function gaugeAirspeed(ctx, x, y, r, state) {
    gaugeFace(ctx, x, y, r, 'KNOTS');
    ticks(ctx, x, y, r, 9, -2.25, 2.25);
    // Green arc, amber arc, red line.
    arc(ctx, x, y, r * 0.88, -0.7, 1.5, '#40e880');
    arc(ctx, x, y, r * 0.88, 1.5, 2.1, '#ffb020');
    arc(ctx, x, y, r * 0.88, 2.1, 2.25, '#ff5040');
    var kt = EW.flight.knots(state.plane);
    needle(ctx, x, y, r, EW.lerp(-2.25, 2.25, EW.clamp(kt / 180, 0, 1)));
    digital(ctx, x, y, r, kt);
  }
  function arc(ctx, x, y, r, from, to, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, from - Math.PI / 2, to - Math.PI / 2); ctx.stroke();
  }
  function digital(ctx, x, y, r, value) {
    ctx.fillStyle = '#0a2018';
    ctx.fillRect(x - r * 0.42, y + r * 0.16, r * 0.84, r * 0.34);
    ctx.fillStyle = '#7fe8a8';
    ctx.font = '700 ' + Math.max(9, r * 0.34) + 'px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(value), x, y + r * 0.42);
  }
  function gaugeHorizon(ctx, x, y, r, state) {
    var p = state.plane;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(p.roll);
    var pitchPx = Math.sin(p.pitch) * r * 1.5;
    ctx.fillStyle = '#3d6ea8'; ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
    ctx.fillStyle = '#fff3e0'; ctx.fillRect(-r * 1.4, pitchPx - 1.5, r * 2.8, 3);
    ctx.strokeStyle = 'rgba(255,243,224,0.8)'; ctx.lineWidth = 2;
    for (var i = -2; i <= 2; i++) {
      if (!i) continue;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, pitchPx + i * r * 0.34);
      ctx.lineTo(r * 0.34, pitchPx + i * r * 0.34);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,196,130,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    // Fixed aircraft symbol.
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.16);
    ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.16);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  function gaugeAltimeter(ctx, x, y, r, state) {
    gaugeFace(ctx, x, y, r, 'ALT FT');
    ticks(ctx, x, y, r, 10, 0, Math.PI * 2 * 0.9);
    var ft = EW.flight.feet(state.plane);
    needle(ctx, x, y, r, (ft % 1000) / 1000 * Math.PI * 2);
    needle(ctx, x, y, r * 0.62, (ft % 10000) / 10000 * Math.PI * 2, '#ffb36b');
    digital(ctx, x, y, r, ft);
  }
  function gaugeHeading(ctx, x, y, r, state) {
    gaugeFace(ctx, x, y, r, 'HDG');
    var hdg = EW.headingDeg(state.plane.heading);
    ctx.fillStyle = P.hud;
    ctx.font = '700 ' + Math.max(9, r * 0.36) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    var points = ['N', 'E', 'S', 'W'];
    for (var i = 0; i < 4; i++) {
      var a = EW.rad(i * 90 - hdg);
      ctx.fillText(points[i], x + Math.sin(a) * r * 0.68, y - Math.cos(a) * r * 0.68 + r * 0.13);
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.94); ctx.lineTo(x - 6, y - r * 0.72); ctx.lineTo(x + 6, y - r * 0.72);
    ctx.closePath(); ctx.fill();
    digital(ctx, x, y, r, EW.pad3(hdg) + '\u00B0');
  }
  function gaugeVsi(ctx, x, y, r, state) {
    gaugeFace(ctx, x, y, r, 'VSI');
    ticks(ctx, x, y, r, 7, -2.4, 2.4);
    var fpm = state.plane.vy * 196.85;
    needle(ctx, x, y, r, EW.clamp(fpm / 2000, -1, 1) * 2.4);
    digital(ctx, x, y, r, (fpm > 0 ? '+' : '') + Math.round(fpm / 50) * 50);
  }
  function gaugeFuel(ctx, x, y, r, state) {
    gaugeFace(ctx, x, y, r, 'FUEL');
    ticks(ctx, x, y, r, 5, -2.0, 2.0);
    arc(ctx, x, y, r * 0.88, -2.0, -1.2, '#ff5040');
    needle(ctx, x, y, r, EW.lerp(-2.0, 2.0, state.plane.fuel / 100));
    digital(ctx, x, y, r, Math.round(state.plane.fuel) + '%');
  }
  function lamp(ctx, x, y, r, label, lit, color) {
    ctx.fillStyle = lit ? color : '#1a2138';
    if (lit) { ctx.shadowColor = color; ctx.shadowBlur = 16; }
    roundRect(ctx, x - r * 1.5, y - r * 0.62, r * 3, r * 1.24, 6); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,196,130,0.5)'; ctx.lineWidth = 1.5;
    roundRect(ctx, x - r * 1.5, y - r * 0.62, r * 3, r * 1.24, 6); ctx.stroke();
    ctx.fillStyle = lit ? '#14100c' : 'rgba(255,201,143,0.55)';
    ctx.font = '800 ' + Math.max(9, r * 0.62) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r * 0.24);
  }

  EW.aircraft = { drawChasePlane: drawChasePlane, drawCockpit: drawCockpit };
})();
