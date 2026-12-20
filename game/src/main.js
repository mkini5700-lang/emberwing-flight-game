// Emberwing main — boot, game state, the frame loop, event handling
// (rings, arrivals, crashes) and transitions between board, flight,
// pause and debrief. Physics runs on a fixed 60 Hz timestep accumulated
// from frame time, so handling feels identical on any refresh rate.
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');
  var W = 960, H = 540;
  var STEP = 1 / 60;

  var state = {
    mode: 'menu', // menu | fly | pause | debrief
    camera: 'chase',
    time: 0,
    selected: 0,
    plane: null,
    mission: null,
    particles: [],
    buttons: [],
    best: [0, 0, 0, 0],
    message: '',
    messageTimer: 0,
    crashReason: '',
    debriefTimer: 0,
    frozen: false,
    edgeWarnAt: -9,
  };
  // A parked Emberwing for the mission-board backdrop.
  parkBackdrop();

  try {
    var saved = window.localStorage.getItem('emberwing-best');
    if (saved) state.best = JSON.parse(saved);
  } catch (err) { /* private mode: bests stay in memory */ }

  function parkBackdrop() {
    var parked = EW.missions.startMission(0);
    state.plane = parked.plane;
    state.mission = parked.mission;
    state.plane.x = 0; state.plane.z = -40;
    state.plane.y = EW.world.RUNWAY.height + 2.2;
    state.plane.heading = 0.4;
    state.particles = [];
  }

  function say(message, seconds) {
    state.message = message;
    state.messageTimer = seconds || 3.2;
    if (statusEl) statusEl.textContent = message;
  }

  function launch(index) {
    var started = EW.missions.startMission(index);
    state.plane = started.plane;
    state.mission = started.mission;
    state.selected = index;
    state.mode = 'fly';
    state.camera = 'chase';
    state.particles = [];
    state.crashReason = '';
    state.debriefTimer = 0;
    EW.audio.ensureAudio();
    EW.audio.clickSound();
    say(state.mission.objective, 4.5);
  }

  function toMenu() {
    state.mode = 'menu';
    parkBackdrop();
  }

  var input = EW.input.createInput(canvas, {
    onKey: function (key) {
      EW.audio.ensureAudio();
      if (state.mode === 'menu') {
        if (key >= '1' && key <= '4') { state.selected = Number(key) - 1; EW.audio.clickSound(); }
        else if (key === 'enter') launch(state.selected);
        return;
      }
      if (state.mode === 'debrief') {
        if (key === 'enter') launch(state.selected);
        else if (key === 'escape') toMenu();
        return;
      }
      if (state.mode === 'pause') {
        if (key === 'p') state.mode = 'fly';
        else if (key === 'r') launch(state.selected);
        else if (key === 'escape') toMenu();
        return;
      }
      // Flying.
      if (key === 'c') {
        state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
        say(state.camera === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.6);
      } else if (key === 'g') {
        state.plane.gear = !state.plane.gear;
        say(state.plane.gear ? 'Gear down' : 'Gear up', 1.6);
      } else if (key === ' ') {
        if (EW.missions.dropCrate(state)) {
          say('Crate away — ' + state.mission.cratesLeft + ' left', 2.2);
        }
      } else if (key === 'p') state.mode = 'pause';
      else if (key === 'r') launch(state.selected);
      else if (key === 'm') say(EW.audio.toggleMute() ? 'Engine muted' : 'Engine sound on', 1.6);
      else if (key === 'escape') toMenu();
    },
    onPointer: function (x, y) {
      EW.audio.ensureAudio();
      if (state.mode !== 'menu') return;
      for (var i = 0; i < state.buttons.length; i++) {
        var b = state.buttons[i];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.action === 'mission') {
            if (state.selected === b.index) launch(b.index);
            else { state.selected = b.index; EW.audio.clickSound(); }
          } else if (b.action === 'launch') launch(state.selected);
          return;
        }
      }
    },
    onWheel: function (delta) {
      if (state.mode === 'fly') {
        state.plane.throttle = EW.clamp(state.plane.throttle + delta, 0, 1);
      }
    },
  });

  function burst(x, y, z, color, count, speed, size) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, up = Math.random() - 0.35;
      state.particles.push({
        x: x, y: y, z: z,
        vx: Math.cos(a) * speed * Math.random(),
        vy: up * speed, vz: Math.sin(a) * speed * Math.random(),
        life: 0.7 + Math.random() * 0.7, maxLife: 1.4,
        size: size * (0.6 + Math.random() * 0.8), color: color,
      });
    }
  }

  function handleEvents(events) {
    var p = state.plane, m = state.mission;
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (e.type === 'liftoff') say('Airborne — gear up with G when ready', 3);
      else if (e.type === 'touchdown') {
        EW.audio.thud(e.firm);
        burst(p.x, p.y - 2, p.z, 'rgba(240,230,210,0.9)', 16, 9, 3);
        say(e.firm ? 'Firm arrival — brake with SPACE' : 'Touchdown — brake with SPACE', 3);
      } else if (e.type === 'bellyLanding') {
        EW.audio.thud(true);
        burst(p.x, p.y, p.z, '#ffb36b', 30, 16, 3.4);
        say('Belly landing! Sparks everywhere.', 3.4);
      } else if (e.type === 'roughLanding') {
        EW.audio.thud(true);
        say('Rough-field arrival — that cost some hull.', 3.4);
      } else if (e.type === 'ring') {
        EW.audio.ringChime();
        var ring = m.rings[e.at - 1];
        burst(ring.x, ring.y, ring.z, '#ffd166', 34, 20, 3.2);
        if (e.at >= e.total) say('All rings clear — land at Cinder Field', 4);
      } else if (e.type === 'ringMiss') EW.audio.missBuzz();
      else if (e.type === 'crateLanded') {
        EW.audio.crateSound(e.score >= 200);
        say(e.score > 0
          ? 'Crate down ' + e.dist + ' m from the beacon — +' + e.score
          : 'Crate lost in the sea!', 3.6);
      } else if (e.type === 'damage' && e.amount >= 8) {
        EW.audio.thud(true);
        say('Hull damage — ' + Math.round(p.hull) + '% left', 2.6);
      } else if (e.type === 'edge' && state.time - state.edgeWarnAt > 6) {
        state.edgeWarnAt = state.time;
        say('Edge of the chart — turning you home', 3);
      } else if (e.type === 'crash') {
        state.crashReason = e.reason;
        EW.audio.crashSound();
        burst(p.x, p.y + 2, p.z, p.splash ? '#bfe8f2' : '#ff8a4a', 60, 26, 4.2);
        burst(p.x, p.y + 3, p.z, 'rgba(70,64,74,0.9)', 34, 13, 5.5);
        say(e.reason, 5);
      }
    }
  }

  function stepParticles(dt) {
    for (var i = state.particles.length - 1; i >= 0; i--) {
      var pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      pt.vy -= 6 * dt;
      pt.vx *= (1 - dt * 1.4); pt.vz *= (1 - dt * 1.4);
    }
    var p = state.plane;
    if (state.mode === 'fly' && p.hull < 55 && !p.onGround && Math.random() < dt * 22) {
      state.particles.push({
        x: p.x, y: p.y + 1, z: p.z, vx: 0, vy: 3, vz: 0,
        life: 1.1, maxLife: 1.1, size: 4.5, color: 'rgba(90,82,92,0.85)',
      });
    }
    if (state.mode === 'fly' && p.crashed && !p.splash && Math.random() < dt * 16) {
      state.particles.push({
        x: p.x + (Math.random() - 0.5) * 8, y: p.y + 2, z: p.z + (Math.random() - 0.5) * 8,
        vx: 0, vy: 9 + Math.random() * 6, vz: 0,
        life: 0.8, maxLife: 0.8, size: 4, color: '#ff7a30',
      });
    }
  }

  function recordBest() {
    var idx = state.mission.index;
    if (state.mission.score > state.best[idx]) {
      state.best[idx] = state.mission.score;
      try {
        window.localStorage.setItem('emberwing-best', JSON.stringify(state.best));
      } catch (err) { /* in-memory only */ }
    }
  }

  function step(dt) {
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.mode !== 'fly') {
      EW.audio.updateEngine(0, 0, false);
      stepParticles(dt);
      return;
    }
    var events = [];
    EW.flight.stepPlane(state.plane, input.sample(), dt, events);
    EW.missions.stepMission(state, dt, events);
    handleEvents(events);
    stepParticles(dt);
    EW.audio.updateEngine(state.plane.throttle, state.plane.speed,
      !state.plane.crashed);
    if (state.mission.finished) {
      state.debriefTimer += dt;
      if (state.debriefTimer > 1.7) {
        state.mode = 'debrief';
        recordBest();
      }
    }
  }

  function draw() {
    EW.render.drawWorld(ctx, W, H, state);
    if (state.mode === 'menu') {
      EW.hud.drawMenu(ctx, W, H, state);
      return;
    }
    if (state.camera === 'cockpit') EW.aircraft.drawCockpit(ctx, W, H, state);
    else EW.aircraft.drawChasePlane(ctx, W, H, state);
    EW.hud.drawHud(ctx, W, H, state);
    if (state.mode === 'pause') EW.hud.drawPause(ctx, W, H, state);
    if (state.mode === 'debrief') EW.hud.drawDebrief(ctx, W, H, state);
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // Never let a hidden tab fly the plane into a hillside.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.mode === 'fly') state.mode = 'pause';
  });

  EW.shots.applyShotFromQuery(state);

  var last = performance.now();
  var accumulator = 0;
  function frame(now) {
    var frameTime = Math.min((now - last) / 1000, 0.12);
    last = now;
    if (!state.frozen) {
      accumulator += frameTime;
      var steps = 0;
      while (accumulator >= STEP && steps < 5) {
        step(STEP);
        accumulator -= STEP;
        steps++;
      }
      if (steps === 5) accumulator = 0; // drop backlog after a long stall
    }
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
})();
