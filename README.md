# best-flight-game-20261219-1200-v1

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/xenopatijaya/best-flight-game-20261219-1200-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/xenopatijaya/best-flight-game-20261219-1200-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**SOLSTICE POST — golden-hour courier seaplane over the Lantern Coast.**

Thread 8 lantern rings, drop guided medkit crates onto a fever ship in a
storm squall, then grease a graded landing on runway 36 before the light
runs out. Three sorties with different goals, three seaplanes with distinct
handling, and a flight model that rewards throttle and turn discipline:
stall horn and nose-drop, fuel burn that punishes full throttle, hull damage
for hard arrivals, water landings for a seaplane that misses the strip, and
a lantern-burner boost refilled by clean ring centres.

- Original canvas 3D archipelago: 11 islands, port town with lit windows,
  lighthouse, hangars, tower, boats, two cloud layers, sunset sky
- Instruments-lit HUD: compass tape, big speed/altitude tapes, artificial
  horizon, sweeping radar, fuel/hull/boost gauges, objective arrow
- Chase / cockpit / tower cameras, mouse look, synthesized WebAudio engine
- Bot-verified: autopilot wins Ring Run and Storm Medkit Drop, flies all
  3 landing gates; 10/18 win-rate across planes × sorties × skill levels
- No external assets or network requests; static files under `game/`

## Run it

```sh
node serve.ts          # http://localhost:8080
node tests/bot.mjs && node tests/playtest.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
```

MIT licensed.
