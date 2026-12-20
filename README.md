# Emberwing — sunset flight over the Cinder Isles

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mkini5700-lang/emberwing-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mkini5700-lang/emberwing-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A complete browser flight game set at dusk over a volcanic archipelago.
Bank through ember rings, drop supply crates onto a rescue beacon, grease a
precision landing onto runway 36, or skim low gates around Mount Cinder's
lava rim — with throttle discipline, stalls, fuel, hull damage, a lit
cockpit, and a debrief that grades every sortie.

![Ember Ring Run](screenshots/1-ring-run.jpg)

## Missions

1. **Ember Ring Run** — take off from Cinder Field, thread 8 rings around
   the isles in order, then land back home.
2. **Beacon Cargo Drop** — drop 3 parachute crates onto the Palm Isle
   rescue beacon; lead the fall, closer crates score more.
3. **Precision Landing** — you are on final for runway 36 at dusk. Gear
   down, aligned, slow and soft in the amber touchdown zone.
4. **Volcano Time Trial** — 6 low gates around Mount Cinder against the
   clock. Stay low, stay fast, don't kiss the basalt.

Every sortie ends in a scored debrief (time vs par, fuel left, hull left,
1–3 stars) — or in the sea, if you fly it that way.

## Controls

| Input | Action |
| --- | --- |
| `1`–`4`, `Enter` | pick a mission, take off |
| `W`/`S` or `↑`/`↓` | pitch up / down |
| `A`/`D` or `←`/`→` | bank & turn |
| `Q` / `E` | rudder yaw |
| `Shift` / `Ctrl`, mouse wheel | throttle up / down |
| drag mouse | steer (bank + pitch) |
| `Space` | drop cargo / wheel brake |
| `G` | landing gear |
| `C` | chase / cockpit camera |
| `P` | pause |
| `R` | restart sortie |
| `M` | mute engine |
| `Esc` | back to the mission board |

## Run it

No build step, no network, no dependencies. Either open `game/index.html`
in a desktop browser, or serve the folder:

```sh
node serve.ts        # then open http://localhost:8080
```

The hand-in program copies `game/` and `screenshots/` to the output
directory and writes the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it's built

Plain canvas 2D, classic scripts (so `file://` works), one job per file
under `game/src/`: `config` (palette, flight numbers, mission cards),
`world` (the Cinder Isles heightfield — one analytic height function drives
the mesh, collision and minimap), `flight` (throttle, banked turns, stall,
fuel, damage, landing judgement), `missions` (four sorties, scoring,
debrief), `render` (sunset sky, sea, polygon islands, runway, rings),
`aircraft` (chase plane + six-gauge lit cockpit), `hud` (compass and
speed/altitude tapes, minimap, mission board), `input`, `audio`
(synthesised engine hum and chimes), `shots` (deterministic `?shot=1..4`
screenshot poses) and `main` (fixed-timestep loop and state machine).

<sub>Entered on [make.fun](https://make.fun/?ref=yjkvqd23&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
