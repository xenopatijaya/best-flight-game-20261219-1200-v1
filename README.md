# best-flight-game-20261219-1200-v1

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/xenopatijaya/best-flight-game-20261219-1200-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/xenopatijaya/best-flight-game-20261219-1200-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**SOLSTICE POST — golden-hour courier seaplane over the Lantern Coast.**

Thread 8 lantern rings, drop guided medkit crates onto a fever ship in a
storm squall, sprint the harbour at rooftop height buzzing the lighthouse
and the tower, grease a graded landing on runway 36, frame five lit
landmarks under the aurora for Mara the harbour master's postcard wall,
scoop the sea to douse three pinewood blazes, then fly the ten-gate lantern
grand tour around all eleven islands. Seven sorties with different goals,
five seaplanes with distinct handling, four hangar refits, twelve feats to
chase, and a flight model that rewards throttle and turn discipline: stall
horn and nose-drop, flaps for slow flight, engine heat that punishes a
held boost, fuel burn that punishes full throttle, hull damage for hard
arrivals, water landings for a seaplane that misses the strip, thermals
that give free height, and a lantern-burner boost refilled by clean rings.

- Original canvas 3D archipelago: 11 islands, port town with lit windows,
  sweeping lighthouse beam, arched hangars, lit tower cab, windsock, PAPI
  glidepath lights, boats with wakes, gull flocks, two cloud layers, sunset sky
- Chunky built seaplane: deep hull with cheatline, bubble canopy, dihedral
  wings on struts, torpedo floats, contrail ribbons, boost flame
- Aurora Photo Run: night sky, three aurora curtains, moon, searchlight
  cone, viewfinder brackets with a live framing meter and shutter flash
- Pinewood Fire: flame cones and smoke columns, sea-scoop spray, a falling
  water curtain, steam when a blaze dies; SP-31 Pelican water-bomber
- Lantern Grand Tour: ten sky-lantern gates, drifting lanterns, thermal
  spiral columns with free lift
- Mara on harbour radio narrates every sortie from the HUD
- Instruments-lit HUD: compass tape, big speed/altitude tapes, artificial
  horizon, sweeping radar, fuel/hull/boost/heat gauges, combo streak,
  wind chip, flaps and tank indicators
- Chase / cockpit / tower cameras, mouse look, synthesized WebAudio engine
- Bot-verified: autopilot wins all 7 sorties across 5 planes × 7 sorties
  × 2 skills (64% win-rate)
- No external assets or network requests; static files under `game/`

## Run it

```sh
node serve.ts          # http://localhost:8080
node tests/bot.mjs && node tests/playtest.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
```

MIT licensed.
