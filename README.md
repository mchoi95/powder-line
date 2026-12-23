# Powder Line

A 3D skiing and snowboarding game that runs in the browser. First lift, bluebird morning, a night of dry Hokkaido powder. It starts in Furano, on terrain shaped from Japan's real elevation survey.

**Play:** https://mchoi95.github.io/powder-line/

![Carving a groomer](docs/groomer.jpg)

| | |
|---|---|
| ![Snowboarding deep powder](docs/powder.jpg) | ![The mountain map](docs/map.jpg) |

## The runs

| Run | Kind | Length | Drop | Snow |
|---|---|---|---|---|
| Morning Ribbon | Mellow groomer | 2.5 km | 553 m | Fresh corduroy |
| Falcon Wall | Steep groomer | 2.0 km | 502 m | Firm, with ice |
| Silent Birches | Powder tree run | 3.0 km | 730 m | Deep and untouched |

**PLACEHOLDER – VERIFY:** run names, slope stats, sun position and every physics number. The names are invented. The lines were traced by hand over the elevation data and are not real, marked runs.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Edge and turn | ← → or A D | Slide your left thumb |
| Push off, then tuck | ↑ or W | Tuck |
| Brake | ↓ or S | Brake |
| Jump | Hold Space, release | Hold Jump, release |
| Lean back, lean forward | Q, E | |
| Camera, back to the run, sound, pause | C, R, M, Esc | Pause button |

Tap to steer and hold to carve. A full brake is a hockey stop, and a feathered brake with a turn is a skid. Skis roll onto edge quickly. A board is slower from edge to edge, and it will bite you if you load the downhill edge while sliding sideways. A gamepad also works.

Riding assist is on "Light" by default. Turn it off in Settings for the full physics.

## Run it yourself

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # physics tests, no network needed
npm run build    # static site in dist/
npm run single   # everything in one file: release/powder-line.html
```

The game needs WebGL 2, and a connection to `cyberjapandata.gsi.go.jp` when it starts. If that server is down, the mountain cannot load and the game says so.

## Adding a mountain

All mountains live in `src/data/mountains.js`. An entry with only a name shows as "Coming soon". To make one playable, copy the `furano` entry and change:

1. **`terrain`**: the zoom-15 tile block to simulate (`core`), and the wider rings for the view (`mid`, `far`). `layers` records which tiles have 5 m survey data. Outside Japan, add a loader next to `src/world/tiles.js` that returns the same height arrays, and check that source's licence.
2. **`sun`**: azimuth and elevation in degrees.
3. **`runs`**: a `route` in zoom-15 pixels relative to `pxOrigin`, plus `halfWidth`, `groom`, `ice` and `flatten`. Everything else follows from these: grooming, tree clearing, marker poles, finish gate, map line and stats.

Lift lines and the base lodge position are still set for Furano, in `src/world/terrain.js` and `src/render/scenery.js`. The colours for the three run types are in `src/ui/ui.js`. A second mountain needs those moved into its own entry.

Then ride it with `node tools/ride.mjs <run> <ski|board>`, which reports time, top speed, g-force and falls.

## How it fits together

- `src/world`: elevation loading, run shaping, forest placement
- `src/sim`: rider physics, equipment numbers, and the test rider
- `src/render`: snow, trees, tracks, spray, rider, camera, final grade
- `src/audio`: live sound synthesis
- `src/ui`, `src/main.js`: menus, touch controls, game loop
- `tools`: automated rides, screenshots, sound measurement

See [BUILD_LOG.md](BUILD_LOG.md) for how it was built, and [CREDITS.md](CREDITS.md) for sources and licences. Code is MIT.
