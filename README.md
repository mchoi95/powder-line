# Powder Line

A 3D skiing and snowboarding game that runs in the browser. Two mountains, both shaped from Japan's real elevation survey: Furano on a crisp bluebird morning, and Niseko in a storm that has not stopped all night.

**Play:** https://mchoi95.github.io/powder-line/

![The cloud opens on Mt Yotei](docs/niseko.jpg)

| | |
|---|---|
| ![Night run in heavy snow](docs/night.jpg) | ![Carving a groomer in Furano](docs/groomer.jpg) |
| ![Birch powder in the storm](docs/birch.jpg) | ![The mountain map](docs/map.jpg) |

## The runs

| Mountain | Run | Kind | Length | Drop | Snow |
|---|---|---|---|---|---|
| Furano | Morning Ribbon | Mellow groomer | 2.5 km | 553 m | Fresh corduroy |
| Furano | Falcon Wall | Steep groomer | 2.0 km | 502 m | Firm, with ice |
| Furano | Silent Birches | Powder tree run | 3.0 km | 730 m | Deep and untouched |
| Niseko | Open Window | Flowing groomer facing Mt Yotei | 2.7 km | 644 m | New snow on corduroy |
| Niseko | Paper Birches | Deep birch run with natural jumps | 1.6 km | 601 m | Knee deep powder |
| Niseko | Lantern Line | Floodlit night run | 1.6 km | 462 m | Floodlit, in heavy snow |

In Niseko the cloud opens on Mt Yotei at a different moment every ride. Sometimes it stays a while, sometimes you get a few seconds.

**PLACEHOLDER – VERIFY:** run names, slope stats, sun position, trick scores and every physics number. The names are invented. The lines were traced by hand over the elevation data and are not real, marked runs.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Edge and turn | ← → or A D | Slide your left thumb |
| Push off, then tuck | ↑ or W | Tuck |
| Brake: feather to scrub, hold for a hockey stop | ↓ or S | Brake |
| Jump: hold longer to go higher | Hold Space, release | Hold Jump, release |
| Swing the snowboard round to switch | X or F, on snow | Switch |
| Turn round when skiing backwards | X or F, on snow | Turn round |
| Spin | ← →, in the air | Slide your left thumb |
| Grab | X or F, in the air | Grab |
| Front flip, back flip | ↑, ↓, in the air | Front flip, Back flip |
| Lean back, lean forward | Q, E | |
| Camera, back to the run, sound, pause | C, R, M, Esc | Pause button |

The phone keeps four buttons. Their labels change when you leave the ground.

**Switch.** Choose regular or goofy before you ride. The label by the speed, the colour of the leading tip (orange is the nose, teal is the tail) and your rider's body all show which way you are going. Skis go backwards only after a 180 in the air.

**Tricks.** Speed, a longer crouch and the shape of the ground all send you further. A hop gives you a 180 at most. Flips need a real kicker: wind lips and rollers are built into every run. Clean landings keep your speed, sketchy ones wobble and score less, bad ones crash. Each run keeps a best time and a separate best trick score.

**The map** in the corner shows where you really are and which way you are heading. The thick coloured part is what you have covered. If you leave the run, it closes in and shows how far off you are.

Riding assist is on "Light" by default. Turn it off in Settings for the full physics.

## Run it yourself

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # physics, tricks, map and weather tests
npm run build    # static site in dist/
npm run single   # everything in one file: release/powder-line.html
```

The game needs WebGL 2, and a connection to `cyberjapandata.gsi.go.jp` when it starts. If that server is down, the mountain cannot load and the game says so.

## Adding a mountain

All mountains live in `src/data/mountains.js`. An entry with only a name shows as "Coming soon". To make one playable, copy the `furano` entry and change:

1. **`terrain`**: the zoom-15 tile block to simulate (`core`), and the wider rings for the view (`mid`, `far`). `layers` records which tiles have 5 m survey data. Outside Japan, add a loader next to `src/world/tiles.js` that returns the same height arrays, and check that source's licence.
2. **`sun`**: azimuth and elevation in degrees.
3. **`runs`**: a `route` in zoom-15 pixels relative to `pxOrigin`, plus `color`, `halfWidth`, `groom`, `ice` and `flatten`. Everything else follows from these: grooming, tree clearing, marker poles, finish gate, run map and stats.
4. **`jumps`** on a run: `[metres down, metres right of centre, height, ramp length, half width, 'lip' or 'roll']`. Put them where the ground falls away afterwards.
5. **`lifts`, `base`, `lodge`, `treeLine`, `view`**: lift lines, the village, where the forest thins, and the camera on the menu.
6. Optional: **`weather`** on a run (`storm`, `open: 'long' | 'glimpse'`, `night`), and `snowDepth`, `fresh`, `birch`, `load` and `peak` on the mountain. `night` places the floodlights by itself.

Download its tiles for testing with `node tools/fetch-tiles.mjs`. Then ride it with `node tools/ride.mjs all all 0 <mountain>` and `node tools/hits.mjs <mountain>`, which report times, falls, jumps and tricks. Link straight to a mountain with `?m=<id>`.

## How it fits together

- `src/world`: elevation loading, run shaping, kickers, forest placement, weather
- `src/sim`: rider physics, tricks and scoring, equipment numbers, and the test rider
- `src/render`: snow, trees, tracks, spray, snowfall, floodlights, rider, camera, final grade
- `src/audio`: live sound synthesis
- `src/ui`, `src/main.js`: menus, run map, touch controls, game loop
- `tools`: automated rides, screenshots, sound measurement

See [BUILD_LOG.md](BUILD_LOG.md) for how it was built, and [CREDITS.md](CREDITS.md) for sources and licences. Code is MIT.
