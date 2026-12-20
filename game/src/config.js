// Emberwing — shared constants: palette, flight numbers, mission cards.
// Classic script: everything hangs off the EW namespace so file:// works.
var EW = window.EW || (window.EW = {});

EW.TITLE = 'EMBERWING';
EW.SUBTITLE = 'Sunset sorties over the Cinder Isles';

// Sunset palette: indigo zenith, ember horizon, teal sea, warm island greens.
EW.PAL = {
  skyTop: '#1b2350', skyMid: '#5a3a7a', skyLow: '#c65a4e', horizon: '#ffb36b',
  sunCore: '#fff3c4', sunGlow: 'rgba(255,166,88,',
  seaDeep: '#123a52', seaMid: '#1b5a6e', seaGlint: 'rgba(255,190,120,',
  sand: [232, 190, 128], grassLow: [86, 150, 84], grassHigh: [52, 112, 70],
  scrub: [140, 140, 78], rock: [96, 78, 84], basalt: [54, 46, 58],
  ash: [168, 152, 150], lava: [255, 96, 32], lavaHot: [255, 190, 64],
  fog: [250, 160, 110],
  ink: '#10182e', panel: 'rgba(10,18,36,0.72)', panelLine: 'rgba(255,196,130,0.55)',
  hud: '#ffe9c9', hudDim: '#ffc98f', accent: '#ffb36b', good: '#7fe8a8',
  warn: '#ffd166', bad: '#ff6b5e', ringNext: '#ffd166', ringLater: '#59e3d0',
  planeBody: '#f4ead8', planeStripe: '#e8552f', planeWing: '#2e6f79',
};

// Flight model numbers (metres, metres/second, radians).
EW.FLY = {
  stallSpeed: 25, cruiseSpeed: 54, maxSpeed: 88, minSpeed: 14,
  throttleAccel: 34, drag: 0.34, gearDrag: 7,
  pitchRate: 0.85, rollRate: 2.4, maxRoll: 1.15, maxPitch: 0.72,
  turnGain: 0.62, rudderRate: 0.35,
  fuelBurnIdle: 0.10, fuelBurnFull: 0.85,
  worldRadius: 3600, ceiling: 1150,
};

// The four sorties. Each card is one selectable mission with a different goal.
EW.MISSIONS = [
  {
    id: 'rings', name: 'Ember Ring Run', tag: 'RACE THE GATES',
    brief: 'Thread 8 ember rings around the isles, then land back at Cinder Field.',
    goal: 'Fly through every ring in order. Gold is next.',
    par: 150, fuel: 100,
  },
  {
    id: 'cargo', name: 'Beacon Cargo Drop', tag: 'SUPPLY DROP',
    brief: 'Drop 3 supply crates onto the rescue beacon on Palm Isle. Lead the fall.',
    goal: 'Press SPACE over the beacon. Closer crates score more.',
    par: 180, fuel: 100,
  },
  {
    id: 'landing', name: 'Precision Landing', tag: 'GREASE IT ON',
    brief: 'You are on final for runway 36 at dusk. Touch down in the marked zone, gently.',
    goal: 'Gear down (G), aligned, slow and soft in the touchdown zone.',
    par: 120, fuel: 70,
  },
  {
    id: 'volcano', name: 'Volcano Time Trial', tag: 'LOW & FAST',
    brief: 'Skim 6 low gates around Mount Cinder\u2019s lava rim against the clock.',
    goal: 'Stay low, stay fast, do not kiss the basalt.',
    par: 110, fuel: 85,
  },
];

EW.CONTROLS = [
  ['W / S or Up / Dn', 'pitch up / down'],
  ['A / D or Left / Right', 'bank & turn'],
  ['Q / E', 'rudder yaw'],
  ['SHIFT / CTRL or wheel', 'throttle up / down'],
  ['drag mouse', 'steer (bank + pitch)'],
  ['SPACE', 'drop cargo / wheel brake'],
  ['G', 'landing gear'],
  ['C', 'chase / cockpit camera'],
  ['P', 'pause'],
  ['R', 'restart sortie'],
  ['M', 'mute engine'],
  ['ESC', 'back to mission board'],
];

EW.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
EW.lerp = function (a, b, t) { return a + (b - a) * t; };
EW.deg = function (rad) { return rad * 180 / Math.PI; };
EW.rad = function (deg) { return deg * Math.PI / 180; };
EW.wrapAngle = function (a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
EW.headingDeg = function (heading) {
  var d = Math.round(EW.deg(heading)) % 360;
  return d < 0 ? d + 360 : d;
};
EW.pad3 = function (n) { return ('00' + n).slice(-3); };
// Deterministic hash noise so terrain, trees and clouds never shuffle.
EW.hash2 = function (x, z) {
  var n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
EW.mixRgb = function (a, b, t) {
  return [EW.lerp(a[0], b[0], t), EW.lerp(a[1], b[1], t), EW.lerp(a[2], b[2], t)];
};
EW.rgb = function (c, alpha) {
  if (alpha === undefined) return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
  return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + alpha + ')';
};
