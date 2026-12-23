# Powder Line

A 3D skiing and snowboarding game that runs in the browser. Two real mountains in Hokkaido, Japan: Furano and Niseko United. The trails, lifts and names are the real ones, laid over Japan's own elevation survey. Pick a lift top, take any fork, cut through the trees, and finish at whichever base you reach.

**Play:** https://mchoi95.github.io/powder-line/

![Carving K1 in Furano, with the Tokachi range across the valley](docs/furano.jpg)

| | |
|---|---|
| ![Mt Yotei from the top of Niseko](docs/yotei.jpg) | ![Birch powder in the storm](docs/birch.jpg) |
| ![Floodlit trail with a junction sign](docs/night.jpg) | ![A groomed trail in Furano](docs/groomer.jpg) |
| ![The Niseko trail map](docs/map.jpg) | ![Riding the chairlift](docs/lift.jpg) |

## The mountains

| | Furano | Niseko United |
|---|---|---|
| Trails | 29 | 76, across Annupuri, Niseko Village, Grand Hirafu and Hanazono |
| Lifts | 9 | 27 (Wonderland Chair rides in two parts) |
| Bases | Furano side, Kitanomine side | One for each of the four areas |
| Weather | Clear morning | Storm with openings, clear, or night on the floodlit trails |

Furano's signs use the resort's own trail codes (A1, B1, K4). In a Niseko storm the cloud opens on Mt Yotei at a different moment every ride.

- **Free ride.** Start from the top of any lift. Trails cross, split and merge where the map data says they do, and signs at the junctions show their names.
- **Ride back up.** Stop at the bottom of a lift and board it. The ride takes a few seconds and you can skip it.
- **At a base** you see the trails you linked, distance, vertical, top speed and tricks.
- **Timed runs.** Tap a trail on the map to race that one trail. Each keeps a best time and a separate best trick score.
- **Edge of the ski area.** Ropes and signs mark it. If you ride on, you get a warning. Go far past them and ski patrol brings you back to the nearest trail.

There are no built jumps. All air comes from the shape of the real ground.

**The game is not a guide to the real resorts.** Some details are still marked `PLACEHOLDER – VERIFY`: the full list is in [BUILD_LOG.md](BUILD_LOG.md).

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
| Full-screen map | M | Tap the small map |
| Ride the lift you are standing at | L | Tap "Ride up" |
| Back to the nearest trail, or walk on from a flat stretch | R | Pause menu, or tap "Walk" |
| Camera, sound, pause | C, N, Esc | Pause button |

**Switch.** Choose regular or goofy before you ride. The label by the speed, the colour of the leading tip (orange is the nose, teal is the tail) and your rider's body all show which way you are going. Skis go backwards only after a 180 in the air.

**Tricks.** Speed, a longer crouch and the shape of the ground all send you further. A hop gives you a 180 at most. Clean landings keep your speed, sketchy ones wobble and score less, bad ones crash.

**The map** shows every trail and lift, coloured by difficulty the way that resort colours them, with your position and direction. The name of the trail you are on is at the top left.

Riding assist is on "Light" by default. Turn it off in Settings for the full physics.

## Run it yourself

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # carving, tricks, trail network, terrain and weather tests
npm run build    # static site in dist/
npm run single   # everything in one file: release/powder-line.html
```

The game needs WebGL 2, and a connection to `cyberjapandata.gsi.go.jp` while you play. The mountain loads in sections around you. If that server is down, the mountain cannot load and the game says so.

`?m=niseko` opens a mountain directly. `?q=light` or `?q=high` sets the graphics.

## Adding a mountain

An entry in `src/data/mountains.js` with only a name shows as "Coming soon". To make one playable:

1. **Trails and lifts.** Take the resort's features from [OpenSkiData](https://openskidata.org). Compare every trail and lift with the resort's current published map, and write what you find into `tools/trails/tables.py`. Then run `tools/trails/build.py`, which writes `src/data/trails/<id>.json`. Keep the credit line and the ODbL notice in that file.
2. **Open ground.** `tools/trails/clearings.py` reads aerial photos to find trail widths and gaps in the forest. The result goes in `public/assets/<id>-open.bin`.
3. **The entry.** Copy `furano` and change the terrain tile blocks, sun, map direction, difficulty colours, first lift, base names and snow. Outside Japan, add a loader next to `src/world/tiles.js`, and check that source's licence.
4. **Test it.** Fill the tile cache with `node tools/fetch-tiles.mjs`, then run `node tools/explore.mjs`. It rides every lift top, every way through every junction, dozens of different long routes to every base, and every timed run.

## How it fits together

- `src/data/trails`: the trail and lift data (ODbL)
- `src/world`: elevation loading, the trail network, snow surface built in sections, forest, signs, weather
- `src/sim`: rider physics, tricks, equipment numbers, lap record, test rider
- `src/render`: snow, far country, trees, lifts, tracks, spray, snowfall, floodlights, rider, camera
- `src/audio`: live sound synthesis
- `src/ui`, `src/main.js`: menus, trail map, touch controls, game loop
- `tools`: data preparation, automated rides, screenshots, cost and sound measurement

See [BUILD_LOG.md](BUILD_LOG.md) for how it was built, and [CREDITS.md](CREDITS.md) for sources and licences. The code is MIT. The files in `src/data/trails` are under the Open Database License.
