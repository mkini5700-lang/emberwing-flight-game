// Emberwing missions — four sorties with different goals, scoring and a
// debrief. A mission owns its rings / crates / target and reads the plane.
(function () {
  'use strict';

  function ring(x, y, z, heading, r) {
    return { x: x, y: y, z: z, heading: heading, r: r || 34, done: false, flash: 0 };
  }

  // Ring course: out of Cinder Field, east to Palm Isle, home over the sea.
  function ringCourse() {
    return [
      ring(0, 150, -780, 0), ring(420, 210, -1250, 0.6),
      ring(1080, 260, -1180, 1.35), ring(1520, 300, -620, 2.2),
      ring(1500, 240, 180, 3.0), ring(900, 200, 720, -2.5),
      ring(320, 170, 880, -2.9), ring(0, 140, 620, Math.PI),
    ];
  }
  // Volcano gates: a low lap of Mount Cinder's rim.
  function volcanoCourse() {
    var v = EW.world.VOLCANO, gates = [];
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2 + 0.5;
      var rad = 620 + (i % 2) * 190;
      gates.push(ring(v.x + Math.sin(a) * rad, 330 + (i % 3) * 55,
        v.z - Math.cos(a) * rad, a + Math.PI / 2, 40));
    }
    return gates;
  }

  function startMission(index) {
    var card = EW.MISSIONS[index];
    var p = EW.flight.newPlane();
    var m = {
      index: index, card: card, time: 0, score: 0, finished: false,
      success: false, headline: '', detail: '', stars: 0,
      rings: [], ringAt: 0, crates: [], cratesLeft: 0, drops: [],
      target: null, objective: card.goal, banner: '', bannerTimer: 0,
      prevSide: 0, landedTimer: 0, message: '',
    };
    p.fuel = card.fuel;
    if (card.id === 'rings') {
      // Start on the runway: throttle up, rotate, race the gates, come home.
      p.x = 0; p.z = 235; p.y = EW.world.RUNWAY.height + 2.2;
      p.heading = 0; p.speed = 0; p.throttle = 0; p.onGround = true; p.gear = true;
      m.rings = ringCourse();
      m.objective = 'Take off north, then thread ring 1 of 8.';
    } else if (card.id === 'cargo') {
      p.x = 250; p.z = -60; p.y = 330; p.heading = 1.05; p.speed = 56;
      p.throttle = 0.66; p.gear = false; p.gearAnim = 0;
      m.cratesLeft = 3;
      var b = EW.world.BEACON;
      m.target = { x: b.x, z: b.z, y: EW.world.terrainHeight(b.x, b.z), r: 85 };
      m.objective = 'Drop 3 crates on the Palm Isle beacon (SPACE).';
    } else if (card.id === 'landing') {
      // On final for runway 36, a little high and fast: sort it out.
      p.x = 55; p.z = 1150; p.y = 235; p.heading = -0.05; p.speed = 47;
      p.throttle = 0.34; p.gear = false; p.gearAnim = 0; p.pitch = -0.06;
      m.target = { x: 0, z: EW.world.RUNWAY.touchdownZ, y: EW.world.RUNWAY.height, r: 90 };
      m.objective = 'Gear down (G). Land in the amber touchdown zone.';
    } else if (card.id === 'volcano') {
      p.x = -420; p.z = -1150; p.y = 420; p.heading = -1.15; p.speed = 66;
      p.throttle = 0.85; p.gear = false; p.gearAnim = 0;
      m.rings = volcanoCourse();
      m.objective = 'Skim gate 1 of 6 around Mount Cinder.';
    }
    return { plane: p, mission: m };
  }

  function nextTarget(m) {
    if (m.rings.length && m.ringAt < m.rings.length) return m.rings[m.ringAt];
    if (m.target) return m.target;
    if (m.card.id === 'rings' || m.card.id === 'volcano') {
      return { x: 0, z: 0, y: EW.world.RUNWAY.height, r: 60, home: true };
    }
    return null;
  }

  // Signed distance of the plane from a ring's plane, plus radial offset.
  function ringGeometry(p, r) {
    var fx = Math.sin(r.heading), fz = -Math.cos(r.heading);
    var dx = p.x - r.x, dy = p.y - r.y, dz = p.z - r.z;
    var along = dx * fx + dz * fz;
    var side = dx * Math.cos(r.heading) + dz * Math.sin(r.heading);
    return { along: along, radial: Math.sqrt(side * side + dy * dy) };
  }

  function dropCrate(state) {
    var p = state.plane, m = state.mission;
    if (m.card.id !== 'cargo' || m.cratesLeft <= 0 || p.onGround) return false;
    m.cratesLeft--;
    m.crates.push({
      x: p.x, y: p.y - 3, z: p.z,
      vx: Math.sin(p.heading) * p.speed, vz: -Math.cos(p.heading) * p.speed,
      vy: p.vy, chute: false, landed: false, score: 0,
    });
    return true;
  }

  function stepCrates(state, dt, events) {
    var m = state.mission;
    for (var i = 0; i < m.crates.length; i++) {
      var c = m.crates[i];
      if (c.landed) continue;
      c.vy -= (c.chute ? 3.2 : 16) * dt;
      if (!c.chute && c.vy < -13) c.chute = true; // canopy pops
      if (c.chute) {
        c.vy = Math.max(c.vy, -7.5);
        c.vx *= (1 - dt * 0.55); c.vz *= (1 - dt * 0.55);
      }
      c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
      var g = Math.max(EW.world.terrainHeight(c.x, c.z), 0);
      if (c.y <= g + 1.5) {
        c.y = g + 1.5; c.landed = true;
        var d = Math.sqrt(Math.pow(c.x - m.target.x, 2) + Math.pow(c.z - m.target.z, 2));
        c.score = d < 25 ? 400 : d < 55 ? 300 : d < 95 ? 200 : d < 160 ? 90 : 25;
        if (EW.world.terrainHeight(c.x, c.z) < 0.5) c.score = 0; // in the drink
        m.drops.push({ dist: Math.round(d), score: c.score });
        m.score += c.score;
        events.push({ type: 'crateLanded', score: c.score, dist: Math.round(d) });
      }
    }
  }

  function stepMission(state, dt, events) {
    var p = state.plane, m = state.mission;
    if (m.finished) return;
    m.time += dt;
    if (m.bannerTimer > 0) m.bannerTimer -= dt;
    stepCrates(state, dt, events);

    if (m.rings.length && m.ringAt < m.rings.length) {
      var r = m.rings[m.ringAt];
      var g = ringGeometry(p, r);
      if (m.prevSide !== 0 && Math.sign(g.along) !== Math.sign(m.prevSide)) {
        if (g.radial <= r.r) {
          r.done = true; r.flash = 1; m.ringAt++;
          m.score += 250;
          events.push({ type: 'ring', at: m.ringAt, total: m.rings.length });
          m.banner = 'RING ' + m.ringAt + ' / ' + m.rings.length + '  +250';
          m.bannerTimer = 1.8;
          m.objective = m.ringAt < m.rings.length
            ? 'Thread ring ' + (m.ringAt + 1) + ' of ' + m.rings.length + '.'
            : 'All rings clear — land back at Cinder Field.';
        } else if (g.radial <= r.r * 1.7) {
          events.push({ type: 'ringMiss' });
          m.banner = 'MISSED THE RING — COME AROUND';
          m.bannerTimer = 1.8;
        }
      }
      m.prevSide = g.along;
    }

    // Endings.
    if (p.crashed) return finish(state, false, 'Sortie lost');
    if (m.card.id === 'cargo' && m.cratesLeft === 0 &&
        m.crates.every(function (c) { return c.landed; })) {
      return finish(state, m.score >= 300, 'Supply run complete');
    }
    if ((p.landed || (p.onGround && p.speed < 4 && m.time > 8)) &&
        !(m.card.id === 'rings' && m.ringAt === 0 && m.time < 20)) {
      m.landedTimer += dt;
      if (m.landedTimer > 0.9) return judgeLanding(state);
    } else m.landedTimer = 0;
    if (p.fuel <= 0 && p.onGround) return finish(state, false, 'Out of fuel');
  }

  function judgeLanding(state) {
    var p = state.plane, m = state.mission, t = p.touchdown;
    if (m.card.id === 'landing') {
      if (!t || !t.onStrip) return finish(state, false, 'Off the runway');
      var zoneDist = Math.abs(t.z - EW.world.RUNWAY.touchdownZ);
      var centre = Math.abs(t.x);
      var soft = EW.clamp(1 - Math.abs(t.vy) / 6.5, 0, 1);
      var pts = Math.round(500 * EW.clamp(1 - zoneDist / 320, 0, 1) +
        250 * EW.clamp(1 - centre / 19, 0, 1) + 250 * soft);
      if (!t.gear) pts = Math.round(pts * 0.35);
      m.score += pts;
      m.detail = 'Touchdown ' + Math.round(zoneDist) + ' m from the zone centre, ' +
        centre.toFixed(0) + ' m off centreline, sink ' +
        Math.abs(t.vy).toFixed(1) + ' m/s' + (t.gear ? '.' : ', gear up!');
      return finish(state, pts >= 420,
        pts >= 800 ? 'Greased it on' : pts >= 420 ? 'Down and safe' : 'A arrival, barely');
    }
    if (m.rings.length && m.ringAt >= m.rings.length) {
      m.score += 400;
      return finish(state, true, 'Course complete, home safe');
    }
    if (m.card.id === 'cargo') return finish(state, m.score >= 300, 'Back on the ground');
    return finish(state, false, 'Landed short of the goal');
  }

  function finish(state, success, headline) {
    var p = state.plane, m = state.mission;
    m.finished = true;
    m.success = success;
    m.headline = headline;
    var timeBonus = Math.max(0, Math.round((m.card.par - m.time) * 4));
    var fuelBonus = Math.round(p.fuel * 2);
    var hullBonus = Math.round(p.hull * 2);
    if (success) m.score += timeBonus + fuelBonus + hullBonus;
    m.bonus = { time: timeBonus, fuel: fuelBonus, hull: hullBonus };
    m.stars = !success ? 0 : (m.score >= 2100 ? 3 : m.score >= 1300 ? 2 : 1);
    if (!m.detail) {
      m.detail = p.crashed ? (state.crashReason || 'The Emberwing did not come home.')
        : 'Time ' + formatTime(m.time) + ' · fuel ' + Math.round(p.fuel) +
          '% · hull ' + Math.round(p.hull) + '%.';
    }
  }

  function formatTime(s) {
    var mm = Math.floor(s / 60), ss = Math.floor(s % 60);
    return mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  EW.missions = {
    startMission: startMission, stepMission: stepMission,
    nextTarget: nextTarget, dropCrate: dropCrate, formatTime: formatTime,
    ringCourse: ringCourse, volcanoCourse: volcanoCourse,
  };
})();
