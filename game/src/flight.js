// Emberwing flight model — throttle, pitch, banked turns, stall, fuel,
// damage, take-off roll, landing judgement and crashes.
(function () {
  'use strict';
  var F = EW.FLY;

  function newPlane() {
    return {
      x: 0, y: 220, z: 900, heading: 0, pitch: 0, roll: 0,
      speed: 54, vy: 0, throttle: 0.62, fuel: 100, hull: 100,
      gear: true, gearAnim: 1, onGround: false, stalled: false,
      propAngle: 0, rudder: 0, elevator: 0, aileron: 0,
      crashed: false, landed: false, splash: false,
      touchdown: null, smokeTimer: 0,
    };
  }

  // input: {pitch:-1..1, roll:-1..1, rudder:-1..1, throttleDelta, brake}
  function stepPlane(p, input, dt, events) {
    if (p.crashed || p.landed) { p.propAngle += dt * p.throttle * 30; return; }
    var W = EW.world;

    p.throttle = EW.clamp(p.throttle + input.throttleDelta * dt, 0, 1);
    if (p.fuel <= 0) p.throttle = 0;
    p.fuel = Math.max(0, p.fuel -
      (F.fuelBurnIdle + F.fuelBurnFull * p.throttle * p.throttle) * dt);
    p.gearAnim = EW.clamp(p.gearAnim + (p.gear ? dt : -dt) * 1.6, 0, 1);

    // Controls bite less at low speed — that is the stall discipline.
    var authority = EW.clamp((p.speed - 12) / 34, 0.25, 1);
    p.elevator = EW.lerp(p.elevator, input.pitch, Math.min(1, dt * 9));
    p.aileron = EW.lerp(p.aileron, input.roll, Math.min(1, dt * 9));
    p.rudder = EW.lerp(p.rudder, input.rudder, Math.min(1, dt * 7));

    if (!p.onGround) {
      p.pitch = EW.clamp(p.pitch + p.elevator * F.pitchRate * authority * dt,
        -F.maxPitch, F.maxPitch);
      if (Math.abs(input.pitch) < 0.05) p.pitch = EW.lerp(p.pitch, 0.015, dt * 0.55);
      p.roll = EW.clamp(p.roll + p.aileron * F.rollRate * authority * dt,
        -F.maxRoll, F.maxRoll);
      if (Math.abs(input.roll) < 0.05) p.roll = EW.lerp(p.roll, 0, dt * 1.15);
      // Banked turn plus a touch of rudder yaw; steep bank bleeds speed.
      var turn = Math.tan(p.roll) * F.turnGain * (46 / Math.max(26, p.speed));
      p.heading = EW.wrapAngle(p.heading + (turn + p.rudder * F.rudderRate) * dt);
    } else {
      p.pitch = EW.lerp(p.pitch, 0, dt * 5);
      p.roll = EW.lerp(p.roll, 0, dt * 5);
      p.heading = EW.wrapAngle(p.heading + p.rudder * 0.22 * dt *
        EW.clamp(p.speed / 30, 0, 1));
      // Rotate once the wing is flying.
      if (input.pitch > 0.25 && p.speed > F.stallSpeed + 6) {
        p.onGround = false;
        p.pitch = 0.16;
        events.push({ type: 'liftoff' });
      }
    }

    // Energy: thrust against drag, gravity along the flight path, gear drag.
    var accel = p.throttle * F.throttleAccel - F.drag * (p.speed - 18) -
      Math.sin(p.pitch) * 24 - p.gearAnim * F.gearDrag * (p.speed / 60) -
      Math.abs(Math.sin(p.roll)) * 3.2;
    if (p.onGround) accel -= input.brake ? 26 : 2.5;
    p.speed = EW.clamp(p.speed + accel * dt, 0, F.maxSpeed + 14);

    p.stalled = !p.onGround && p.speed < F.stallSpeed;
    var sink = p.stalled ? (F.stallSpeed - p.speed) * 0.85 + 3.5 : 0;
    if (p.stalled) p.pitch = EW.lerp(p.pitch, -0.34, dt * 1.5); // nose drops
    p.vy = p.onGround ? 0 : Math.sin(p.pitch) * p.speed - sink;

    var fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
    var groundSpeed = p.onGround ? p.speed : p.speed * Math.cos(p.pitch);
    p.x += fx * groundSpeed * dt;
    p.z += fz * groundSpeed * dt;
    p.y += p.vy * dt;
    if (p.y > F.ceiling) { p.y = F.ceiling; p.pitch = Math.min(p.pitch, 0); }
    p.propAngle += dt * (6 + p.throttle * 90);

    // Soft world edge: warn, and a gentle push back toward the isles.
    var distHome = Math.sqrt(p.x * p.x + p.z * p.z);
    if (distHome > F.worldRadius) {
      var home = Math.atan2(-p.x, p.z);
      p.heading = EW.wrapAngle(p.heading +
        EW.clamp(EW.wrapAngle(home - p.heading), -1, 1) * dt * 0.35);
      events.push({ type: 'edge' });
    }

    touchGround(p, W, events, dt);
  }

  function touchGround(p, W, events, dt) {
    var ground = Math.max(W.terrainHeight(p.x, p.z), 0);
    var gearHeight = 2.2;
    if (p.y > ground + gearHeight) { if (!p.onGround) return; p.onGround = false; return; }
    var overWater = W.terrainHeight(p.x, p.z) < 0.5;
    var onStrip = W.onRunway(p.x, p.z, 2);
    var aligned = Math.abs(Math.cos(p.heading)) > 0.9; // north or south bound
    var gentle = p.vy > -6.5 && Math.abs(p.roll) < 0.4;

    if (p.onGround) { // rolling: stay glued, watch for running off the strip
      p.y = ground + gearHeight;
      if (!onStrip && !overWater && p.speed > 34) damage(p, 26 * dt, events, 'rough');
      if (overWater && p.speed > 6) crash(p, events, 'You ditched in the sea.');
      return;
    }
    // First contact from the air.
    p.touchdown = {
      x: p.x, z: p.z, vy: p.vy, speed: p.speed, heading: p.heading,
      onStrip: onStrip, aligned: aligned, gear: p.gear,
    };
    if (overWater) { crash(p, events, 'You ditched in the sea off the isles.'); p.splash = true; return; }
    if (!p.gear) {
      if (onStrip && gentle && p.speed < 58) {
        damage(p, 34, events, 'belly');
        p.landed = true; p.onGround = true; p.y = ground + 1.2;
        events.push({ type: 'bellyLanding' });
      } else crash(p, events, 'Gear-up arrival into the hillside.');
      return;
    }
    if (onStrip && aligned && gentle && p.speed < 66) {
      p.onGround = true;
      p.y = ground + gearHeight;
      p.pitch = 0; p.vy = 0;
      if (p.touchdown.vy < -4.2) damage(p, 12, events, 'firm');
      events.push({ type: 'touchdown', firm: p.touchdown.vy < -4.2 });
      return;
    }
    if (onStrip && !aligned) { crash(p, events, 'You landed across the runway and slewed off.'); return; }
    if (p.vy <= -6.5 || Math.abs(p.roll) >= 0.4) {
      crash(p, events, 'Too hard — the airframe folded on impact.');
      return;
    }
    // A rough-field arrival: survivable, expensive.
    damage(p, 30, events, 'rough');
    p.onGround = true; p.landed = true; p.y = ground + gearHeight; p.vy = 0;
    events.push({ type: 'roughLanding' });
  }

  function damage(p, amount, events, why) {
    if (p.crashed) return;
    p.hull = Math.max(0, p.hull - amount);
    events.push({ type: 'damage', amount: amount, why: why });
    if (p.hull <= 0) crash(p, events, 'The Emberwing broke up.');
  }
  function crash(p, events, reason) {
    if (p.crashed) return;
    p.crashed = true;
    p.hull = Math.min(p.hull, 18);
    events.push({ type: 'crash', reason: reason });
  }

  // Knots and feet for the instruments, from internal metres.
  function knots(p) { return Math.round(p.speed * 1.944); }
  function feet(p) { return Math.max(0, Math.round(p.y * 3.281)); }
  function aglFeet(p) {
    var g = Math.max(EW.world.terrainHeight(p.x, p.z), 0);
    return Math.max(0, Math.round((p.y - g) * 3.281));
  }

  EW.flight = {
    newPlane: newPlane, stepPlane: stepPlane, damage: damage, crash: crash,
    knots: knots, feet: feet, aglFeet: aglFeet,
  };
})();
