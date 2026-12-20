// Emberwing screenshot poses — ?shot=1..4 freezes a deterministic, rich
// gameplay frame (real state, real renderer) for the entry screenshots.
(function () {
  'use strict';

  function seedParticles(state, x, y, z, color, count, spread) {
    for (var i = 0; i < count; i++) {
      state.particles.push({
        x: x + (EW.hash2(i, 3) - 0.5) * spread,
        y: y + (EW.hash2(i, 5) - 0.5) * spread * 0.7,
        z: z + (EW.hash2(i, 7) - 0.5) * spread,
        vx: 0, vy: 0, vz: 0,
        life: 0.9, maxLife: 1.2, size: 2.6 + EW.hash2(i, 9) * 3.4, color: color,
      });
    }
  }

  function pose(state, missionIndex, camera, time) {
    var started = EW.missions.startMission(missionIndex);
    state.plane = started.plane;
    state.mission = started.mission;
    state.mode = 'fly';
    state.camera = camera;
    state.time = time;
    state.frozen = true;
    state.particles = [];
    state.message = ''; state.messageTimer = 0;
    return state;
  }

  // 1 — Cover: chase view banking toward the gold ring, volcano beyond.
  function shotRingRun(state) {
    pose(state, 0, 'chase', 14.2);
    var p = state.plane, m = state.mission;
    p.x = 565; p.y = 242; p.z = -895;
    p.heading = -0.27; p.pitch = 0.045; p.roll = -0.34; p.vy = 2.8;
    p.speed = 62; p.throttle = 0.8; p.fuel = 84; p.hull = 97;
    p.gear = false; p.gearAnim = 0; p.onGround = false; p.propAngle = 0.7;
    p.aileron = -0.5; p.elevator = 0.2;
    m.ringAt = 1; m.rings[0].done = true; m.time = 47; m.score = 250;
    m.objective = 'Thread ring 2 of 8.';
    m.banner = 'RING 1 / 8  +250'; m.bannerTimer = 1.6;
    seedParticles(state, 0, 155, -780, '#ffd166', 26, 90);
    return state;
  }

  // 2 — Cockpit on final: lit gauges, runway and touchdown zone ahead.
  function shotCockpitFinal(state) {
    pose(state, 2, 'cockpit', 22.6);
    var p = state.plane, m = state.mission;
    p.x = 14; p.y = 96; p.z = 315;
    p.heading = -0.028; p.pitch = -0.075; p.roll = 0.05;
    p.speed = 43; p.throttle = 0.32; p.fuel = 57; p.hull = 100;
    p.gear = true; p.gearAnim = 1; p.onGround = false; p.vy = -3.4;
    p.propAngle = 2.1; p.elevator = -0.15; p.aileron = 0.1;
    m.time = 38;
    m.objective = 'Gear down. Land in the amber touchdown zone.';
    state.message = 'PAPI: two white, two red — on glidepath';
    state.messageTimer = 4;
    return state;
  }

  // 3 — Cargo drop: crate under canopy over the Palm Isle beacon.
  function shotCargoDrop(state) {
    pose(state, 1, 'chase', 31.4);
    var p = state.plane, m = state.mission;
    p.x = 615; p.y = 332; p.z = -255;
    p.heading = 0.47; p.pitch = -0.02; p.roll = 0.3; p.vy = -1.1;
    p.speed = 57; p.throttle = 0.68; p.fuel = 71; p.hull = 92;
    p.gear = false; p.gearAnim = 0; p.onGround = false; p.propAngle = 1.3;
    p.aileron = 0.4;
    m.time = 74; m.score = 650; m.cratesLeft = 1;
    m.drops = [{ dist: 31, score: 300 }, { dist: 58, score: 350 }];
    m.crates = [{
      x: 1015, y: 238, z: -655, vx: 9, vz: -8, vy: -7.5,
      chute: true, landed: false, score: 0,
    }];
    m.objective = 'One crate left — lead the beacon, then SPACE.';
    m.banner = 'CRATE AWAY — WATCH THE DRIFT';
    m.bannerTimer = 1.7;
    return state;
  }

  // 4 — Volcano time trial: low and fast past Mount Cinder's lava rim.
  function shotVolcanoTrial(state) {
    pose(state, 3, 'chase', 9.8);
    var p = state.plane, m = state.mission;
    // East of Mount Cinder, diving west through a gate toward the crater.
    m.rings[0] = { x: -1140, y: 512, z: -1750, heading: -Math.PI / 2, r: 42, done: false, flash: 0 };
    p.x = -625; p.y = 552; p.z = -1690;
    p.heading = -Math.PI / 2 + 0.13; p.pitch = -0.055; p.roll = 0.42; p.vy = -4.1;
    p.speed = 76; p.throttle = 0.94; p.fuel = 46; p.hull = 78;
    p.gear = false; p.gearAnim = 0; p.onGround = false; p.propAngle = 2.8;
    p.aileron = 0.65; p.elevator = -0.1;
    m.time = 21; m.score = 0;
    m.objective = 'Skim gate 1 of 6 around Mount Cinder.';
    seedParticles(state, p.x - Math.sin(p.heading) * 60, p.y - 6,
      p.z + Math.cos(p.heading) * 60, 'rgba(120,110,120,0.8)', 12, 46);
    return state;
  }

  var POSES = { 1: shotRingRun, 2: shotCockpitFinal, 3: shotCargoDrop, 4: shotVolcanoTrial };

  // Returns true when a ?shot= pose was applied.
  function applyShotFromQuery(state) {
    var match = /[?&]shot=([1-4])\b/.exec(window.location.search || '');
    if (!match) return false;
    POSES[match[1]](state);
    return true;
  }

  EW.shots = { applyShotFromQuery: applyShotFromQuery, POSES: POSES };
})();
