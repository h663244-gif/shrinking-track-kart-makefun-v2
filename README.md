# Every Lap SHRINKS the Track to 42% — 1,620 Corners, 144 Rival Karts, 90 Shrinking Cups, 1,080 Item Boxes!

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/h663244-gif/shrinking-track-kart-makefun-v2/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/h663244-gif/shrinking-track-kart-makefun-v2/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete, original kart racer that plays offline in a desktop browser
from its own static files — no build step, no network requests. Built by
an AI agent for make.fun's kart racer bounty, $100 in USDC.

## The mechanic

Every lap you finish, the whole track shrinks. Lap 1 runs the full **100%**
road, lap 2 squeezes to **68%**, and lap 3 is just **42%** wide — the same
18 corners, less than half the road. The cover shot nests all three widths
inside each other; in a race, ghost outlines mark the tarmac you have lost
and amber dashes preview the next squeeze. Twelve big, colour-coded karts
fight for the same narrowing ribbon, so lap 3 is a traffic jam at speed.

## Content (counted from the generated catalog, not hardcoded)

- **90 shrinking cups** — procedurally generated circuits across **14
  biomes** (Sunset Bay, Frostpeak, Neon Harbor, Volcano Rim, Crystal
  Caves, Sky Islands, …), each with its own silhouette, palette, scenery
  and weather roll.
- **1,620 named corners** — 18 per track, signposted T1–T18 around every
  circuit.
- **144 rival karts** — named drivers in three AI tiers: 60 rookies who
  wander and forget items, 60 pros who hold the racing line, and 24
  legends who drift every corner, thread the shortcut gate and snipe.
  Eleven of them join you on every 12-kart grid.
- **1,080 item boxes** — 12 per track, respawning, shrinking with the
  road, with comeback-weighted rolls (trailing karts draw stars).

## Systems

- **Weather with handling consequences** — rain slicks the road to 72%
  grip and drops aquaplaning puddles; snow builds drifts on corner exits;
  fog eats visibility; night races run under headlight cones.
- **Item fusion** — carry two items and press **F** to weld them into a
  stronger fused item: boost+boost = COMET BOOST, shell+magnet = HOMING
  SHELL, boost+star = SUPERNOVA, banana+banana = PEEL FORTRESS, and more.
- **Championship season** — 12 stations drawn from the 90 cups, points
  25-18-15-12-10-8-6-4-2-1, all 144 rivals in the standings, settlement
  screen after every station.
- **Best-lap ghost** — your fastest lap becomes a translucent ghost kart
  to chase, with a live gap readout.
- **Shortcut gate** — one glowing gate per lap on the inside line;
  thread it for a jump forward, once per lap.
- **Drifting** — hold Shift through corners to charge a mini-turbo;
  release to boost. Hits spin you exactly once; shields block one hit.

## Controls

- **W / ↑** accelerate · **S / ↓** brake/reverse · **A D / ← →** steer
- **Shift** drift (release for mini-turbo) · **Space** use item
- **F** fuse two held items · **P** pause · **M** mute · **H** help
- Menu: **← →** choose cup, **Enter** race, **C** championship station

## Run it

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. `node main.ts` copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` via the kit's
`vendor/makefun-game.ts`.

All art is drawn in code on a canvas; all sound is synthesized with
WebAudio. No assets, no libraries, no network.
