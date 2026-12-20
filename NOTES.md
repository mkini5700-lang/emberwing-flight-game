# Emberwing — build notes

Entry for make.fun `best-flight-game-20261220-1200` ("Make the best flight
game", $100). Original game, art, names and sounds; no libraries vendored
into the game, no network requests, classic scripts so `file://` works.

## Facts

- Static game under `game/` (`index.html` + `game/src/*.js`, one job each:
  config, world, flight, missions, render, aircraft, hud, input, audio,
  shots, main). `main.ts` copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via the kit's
  `vendor/makefun-game.ts`, copied byte-identical from the starter.
  `LICENSE` and `serve.ts` are the kit starter's, unchanged.
- World: analytic heightfield archipelago (9 islands + Mount Cinder volcano
  with lava crater), flattened airfield plateau with runway 36/18, edge
  lights, PAPI lights, hangar, houses, lighthouse with rotating beam,
  palms/pines, drifting clouds, sea glints, ember motes. The same height
  function drives the rendered mesh, collision and the minimap.
- Flight model: throttle with drag and gear drag, pitch/roll with
  speed-dependent authority, banked turns, rudder yaw, stall (nose drop,
  sink, warning), fuel burn, hull damage, take-off roll and rotation,
  landing judgement (strip, alignment, sink rate, gear), belly/rough-field
  arrivals, ditching, crashes. Fixed 60 Hz timestep.
- Four selectable missions with different goals: 8-ring course with a
  landing finish, 3-crate parachute cargo drop scored by distance,
  precision landing graded on touchdown zone/centreline/sink, and a
  6-gate volcano time trial. Scored debrief with stars and best scores.
- Views: chase (drawn aircraft, banked, nav lights, prop disc, shadow) and
  cockpit (six lit gauges, warning lamps, yoke, throttle quadrant), toggled
  with `C`. HUD: compass tape + heading, speed and altitude tapes, AGL,
  VSI, fuel/hull/throttle bars, gear state, circular minimap, objective
  banner, target marker/edge arrow, stall/fuel/gear warnings.
- Audio: synthesised WebAudio engine hum following throttle plus ring
  chimes, thuds and crash sounds; `M` mutes. No audio files.
- Screenshots: `screenshots/1..4-*.jpg`, 912×513, real headless-Chromium
  renders of the game's own `?shot=1..4` deterministic poses (ring run,
  cockpit final, cargo drop, volcano trial), recompressed whole-image to
  JPEG only. `shots.json` lists the poses.

## Verified locally

- `node --check` on every `game/src/*.js`.
- Headless Chromium renders of all four shot poses and the mission board,
  visually inspected and iterated.
- Node simulation of the flight/mission logic: take-off and rotation, ring
  pass scoring, cargo drop and landing scoring, volcano crash, landing
  judgement (including an arrival past the runway end scored as off-strip).
- `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` writes `game/`, `screenshots/`
  and a sane `dossier.json`.
