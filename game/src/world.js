// Emberwing world — the Cinder Isles heightfield, runway, and scenery data.
// One analytic height function drives the mesh, collision and the minimap,
// so what you see is exactly what you can hit.
(function () {
  'use strict';

  // Islands: centre, radius, peak height. North is -z, east is +x.
  var ISLANDS = [
    { x: 0, z: 60, r: 780, h: 62, name: 'Cinder Field Isle' },
    { x: 1350, z: -950, r: 640, h: 128, name: 'Palm Isle' },
    { x: 1750, z: 750, r: 860, h: 252, name: 'East Ridge' },
    { x: -950, z: 1450, r: 700, h: 158, name: 'South Isle' },
    { x: 950, z: 1650, r: 560, h: 96, name: 'Low Cay' },
    { x: 350, z: -2650, r: 920, h: 272, name: 'Far North Isle' },
    { x: -2350, z: -350, r: 620, h: 150, name: 'West Skerry' },
    { x: -2050, z: 1150, r: 540, h: 110, name: 'Ember Cay' },
    { x: 2450, z: -1750, r: 700, h: 190, name: 'Gull Rock' },
  ];
  var VOLCANO = { x: -1550, z: -1750, r: 1050, h: 430, craterR: 190, name: 'Mount Cinder' };

  // Runway 36/18 on the home isle: a flat strip running north-south.
  var RUNWAY = {
    x: 0, z: 0, length: 560, width: 38, height: 20, heading: 0,
    thresholdZ: -250, touchdownZ: -150, // landing northbound, zone near north end
  };

  function valueNoise(x, z) {
    var xi = Math.floor(x), zi = Math.floor(z);
    var xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    var a = EW.hash2(xi, zi), b = EW.hash2(xi + 1, zi);
    var c = EW.hash2(xi, zi + 1), d = EW.hash2(xi + 1, zi + 1);
    return EW.lerp(EW.lerp(a, b, u), EW.lerp(c, d, u), v);
  }
  function fbm(x, z) {
    return valueNoise(x, z) * 0.55 + valueNoise(x * 2.3 + 7, z * 2.3 + 3) * 0.3 +
      valueNoise(x * 5.1 + 13, z * 5.1 + 9) * 0.15;
  }

  // Terrain height in metres; sea level is 0.
  function terrainHeight(x, z) {
    var h = -16;
    for (var i = 0; i < ISLANDS.length; i++) {
      var isle = ISLANDS[i];
      var dx = x - isle.x, dz = z - isle.z;
      var d2 = (dx * dx + dz * dz) / (isle.r * isle.r);
      if (d2 > 2.6) continue;
      var dome = Math.exp(-d2 * 1.65);
      var rough = 0.72 + 0.56 * fbm(x * 0.0016 + i * 9, z * 0.0016);
      h = Math.max(h, -16 + (isle.h + 16) * dome * rough);
    }
    // Mount Cinder: a steep cone with a dipped, lava-lit crater.
    var vx = x - VOLCANO.x, vz = z - VOLCANO.z;
    var vd = Math.sqrt(vx * vx + vz * vz);
    if (vd < VOLCANO.r * 1.7) {
      var cone = VOLCANO.h * Math.max(0, 1 - vd / VOLCANO.r);
      cone = Math.pow(cone / VOLCANO.h, 1.25) * VOLCANO.h;
      cone *= 0.9 + 0.2 * fbm(x * 0.004, z * 0.004);
      if (vd < VOLCANO.craterR) {
        var t = vd / VOLCANO.craterR;
        cone = EW.lerp(VOLCANO.h * 0.6, cone, t * t); // crater floor below the rim
      }
      h = Math.max(h, -16 + cone);
    }
    // Flatten the airfield plateau and the runway strip itself.
    var ax = Math.abs(x - RUNWAY.x), az = Math.abs(z - RUNWAY.z);
    var flatX = EW.clamp((190 - ax) / 130, 0, 1);
    var flatZ = EW.clamp((430 - az) / 170, 0, 1);
    var flat = Math.min(flatX, flatZ);
    if (flat > 0) h = EW.lerp(h, RUNWAY.height, flat * flat * (3 - 2 * flat));
    return h;
  }

  function isLava(x, z, h) {
    var dx = x - VOLCANO.x, dz = z - VOLCANO.z;
    return (dx * dx + dz * dz) < VOLCANO.craterR * VOLCANO.craterR * 0.72 && h > 235;
  }
  function onRunway(x, z, pad) {
    pad = pad || 0;
    return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + pad &&
      Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + pad;
  }

  // Ground colour by height, slope and a little per-vertex variation.
  function groundColor(x, z, h, slope) {
    var P = EW.PAL;
    var n = EW.hash2(Math.round(x / 64), Math.round(z / 64)) * 0.05 - 0.025;
    var c;
    if (isLava(x, z, h)) {
      var pulse = 0.5 + 0.5 * EW.hash2(Math.round(x / 48), Math.round(z / 48));
      c = EW.mixRgb(P.lava, P.lavaHot, pulse);
    } else if (h < 2.5) c = P.sand;
    else if (h < 17) c = EW.mixRgb(P.sand, P.grassLow, (h - 2.5) / 14.5);
    else if (h < 78) c = EW.mixRgb(P.grassLow, P.grassHigh, (h - 17) / 61);
    else if (h < 165) c = EW.mixRgb(P.grassHigh, P.scrub, (h - 78) / 87);
    else if (h < 285) c = EW.mixRgb(P.scrub, P.rock, (h - 165) / 120);
    else c = EW.mixRgb(P.rock, P.ash, EW.clamp((h - 285) / 145, 0, 1));
    if (slope > 0.55 && h > 8 && !isLava(x, z, h)) {
      c = EW.mixRgb(c, h > 240 ? P.basalt : P.rock, EW.clamp((slope - 0.55) * 1.5, 0, 0.8));
    }
    var shade = 1 + n;
    return [c[0] * shade, c[1] * shade, c[2] * shade];
  }

  // Scenery anchors: houses by the field, a lighthouse, beacon isle camp.
  var HOUSES = [];
  (function seedHouses() {
    var spots = [[120, -190], [165, -120], [130, -40], [180, 60], [140, 150], [-150, -90], [-180, 40], [-135, 190]];
    for (var i = 0; i < spots.length; i++) {
      HOUSES.push({
        x: spots[i][0], z: spots[i][1],
        w: 26 + EW.hash2(i, 3) * 16, d: 22 + EW.hash2(i, 5) * 12,
        h: 13 + EW.hash2(i, 7) * 8, hue: i % 3,
      });
    }
  })();
  var LIGHTHOUSE = { x: 430, z: -560 };
  var BEACON = { x: 1350, z: -950 }; // Palm Isle rescue camp

  // Clouds: fixed puffs drifting slowly east, drawn as billboards.
  var CLOUDS = [];
  (function seedClouds() {
    for (var i = 0; i < 46; i++) {
      CLOUDS.push({
        x: (EW.hash2(i, 11) - 0.5) * 6400,
        z: (EW.hash2(i, 23) - 0.5) * 6400,
        y: 430 + EW.hash2(i, 37) * 330,
        r: 130 + EW.hash2(i, 41) * 240,
        seed: i * 1.7,
      });
    }
  })();

  // Tree test for a grid cell: palms near shore, pines higher up.
  function treeAt(gx, gz) {
    var roll = EW.hash2(gx * 3 + 1, gz * 3 + 2);
    if (roll > 0.42) return null;
    var x = gx * 58 + (EW.hash2(gx, gz) - 0.5) * 34;
    var z = gz * 58 + (EW.hash2(gz, gx) - 0.5) * 34;
    if (onRunway(x, z, 60)) return null;
    var h = terrainHeight(x, z);
    if (h < 6 || h > 175) return null;
    var slope = Math.abs(terrainHeight(x + 24, z) - h) + Math.abs(terrainHeight(x, z + 24) - h);
    if (slope > 26) return null;
    return { x: x, z: z, y: h, palm: h < 34, size: 13 + roll * 22, lean: (roll - 0.21) * 0.5 };
  }

  EW.world = {
    ISLANDS: ISLANDS, VOLCANO: VOLCANO, RUNWAY: RUNWAY,
    HOUSES: HOUSES, LIGHTHOUSE: LIGHTHOUSE, BEACON: BEACON, CLOUDS: CLOUDS,
    terrainHeight: terrainHeight, groundColor: groundColor,
    isLava: isLava, onRunway: onRunway, treeAt: treeAt, fbm: fbm,
  };
})();
