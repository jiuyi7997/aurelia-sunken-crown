# AURELIA — The Sunken Crown

A complete, original, offline open-world adventure for a desktop browser.
One hand-built continent (3400×2500) with seven named regions — Emberfall
Town, the Whisperwood, Mirror Lake, Frostpeak, the Sunscar Desert, Gull
Harbor, Castle Aurelia and the Windmill Fields — joined by a real road
network you can walk or drive end to end.

## The journey
Elder Mira sends you for three Sun Shards sleeping in the Whisperwood.
Carry them to the Mirror Lake shrine, cross the desert to light the
Sunscar Obelisk, then return to Castle Aurelia to raise the Sunken Crown.
Five quests, each with coin rewards, a golden dotted route guide, a light
beacon at the target, an off-screen direction arrow and a live minimap.

## What's in the world
- **Walk or drive**: on foot (WASD/arrows, Shift to sprint, click to
  travel) or behind the wheel of the Sunrunner rover (E to enter/leave) —
  faster on roads, dust trails, headlights at night, synthesized engine hum.
- **Living map**: minimap with regions, roads, quest marker and player
  arrow; M opens the full continent map with the quest route drawn on it.
- **People & pickups**: 8 named NPCs with roles and dialogue, 48 hidden
  coins, 3 glowing Sun Shards, market stalls, a fountain, boats, a rotating
  windmill, a sweeping lighthouse beam.
- **Day, night & weather**: a full day cycle (dawn → golden hour → dusk →
  starry night), lit windows and road lamps, forest fireflies, drifting
  clouds and birds; T advances time, R summons rain with synthesized audio.
- **Screens**: illustrated title over the live town, pause (P), help (H),
  and a victory screen with journey stats (coins, distance walked/driven,
  people met, time) and fireworks over the castle.
- **Audio**: 100% WebAudio synthesis — pickups, quest fanfares, birdsong,
  rain, rover hum. No audio files, no network, no CDN. N mutes.

## Controls
WASD/arrows move · Shift sprint · E interact/drive · click travel ·
click minimap pin waypoint · M map · T time · R rain · F zoom ·
Q waypoint to quest · H help · P pause · N sound.

## Files
- `game/index.html` — page shell; open it in desktop Chrome, no network needed.
- `game/src/world.js` — continent data: regions, roads, houses, NPCs,
  quests, seeded scatter (300 trees, pines, cacti, flowers, lamps).
- `game/src/main.js` — simulation, 2.5D renderer (pre-rendered terrain,
  y-sorted scenery), HUD/minimap/full map, input, screenshot staging.
- `game/src/audio.js` — synthesized WebAudio soundscape.
- `main.ts` — Node 22 entry: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `screenshots/` — four real renders: Emberfall Town quest start, driving
  the Sunrunner at Mirror Lake, the lit Sunscar Obelisk at dusk, full map.
- `shots.json` — how each screenshot state is reproduced (`?shot=` parameter).

## Run
Open `game/index.html` in a desktop browser. Or build the dossier:
`MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts`
[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/jiuyi7997/aurelia-sunken-crown/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/jiuyi7997/aurelia-sunken-crown/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

