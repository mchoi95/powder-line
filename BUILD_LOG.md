# Build log

Physics numbers, trick scores, slope stats and run names throughout the game are **PLACEHOLDER – VERIFY**. They were tuned to look and behave plausibly, not measured on snow.

## Milestones

| | What | How it was checked |
|---|---|---|
| M1 | Real Furano terrain from GSI tiles, three runs laid over it | Slope profiles, relief maps |
| M2 | Ski and snowboard physics | Automated rides on all six run and gear pairs, stopping-distance bench, unit tests |
| M3 | Snow, low sun, sky, 200,000 trees, lasting tracks | Screenshots at many points on each run |
| M4 | Rider, body movement, camera, spray | Frame sequences of carves, hockey stops, jumps and falls |
| M5 | Sound | Each surface rendered offline, then loudness and frequency balance measured |
| M6 | Map, HUD, results, best line. Mellow run polished first | Full laps in the real game, both gears |
| M7 | Steep groomer and powder trees | Full laps in the real game, both gears |
| M8 | Phone layout, lighter graphics, licences, publishing | Portrait and landscape phone sizes, real-time key-press test on the built site |

## Version 2 milestones: switch, tricks, live map, Niseko

| | What | How it was checked |
|---|---|---|
| P1 | Snowboard switch, regular and goofy, jumps, spins, flips, grabs, landings, ski hockey stop | 108 recorded version 1 rides replayed and matched exactly, trick bench, full trick laps of Furano, frame sequences of each move |
| P2 | Live run map | Marker read back from the drawing at the top, middle, bottom and 90 m off the run. It was within about one map pixel each time |
| P3 | Niseko: terrain, three runs, storm, cloud opening, floodlit night, mountain switching | Plain and trick laps on ski and board, weather tests over many random rides, screenshots |

The version before this work is saved on the branch `saved/v1.0-furano`.

## Automated test rides, version 1

Fixed 120 Hz physics, light assist, test rider with conservative speed limits. A person should beat these times.

| Run | Gear | Time | Top speed | Falls |
|---|---|---|---|---|
| Morning Ribbon | Ski | 2:42 | 73 km/h | 0 |
| Morning Ribbon | Snowboard | 2:57 | 73 km/h | 0 |
| Falcon Wall | Ski | 2:16 | 79 km/h | 0 |
| Falcon Wall | Snowboard | 2:27 | 84 km/h | 0 |
| Silent Birches | Ski | 5:45 | 53 km/h | 1 (hit a tree) |
| Silent Birches | Snowboard | 4:35 | 56 km/h | 1 (hit a tree) |

## Automated trick laps, version 2

Full laps in the real game on the production build. The test rider hits the kickers and works through a fixed list of tricks, so it also tries some that do not fit the jump. It fell four times. The lap logs do not record the cause of each fall, but the same rider without tricks never falls, so they come from the tricks.

| Mountain | Run | Gear | Time | Top speed | Falls | Tricks | Best trick |
|---|---|---|---|---|---|---|---|
| Furano | Morning Ribbon | Ski | 2:32 | 78 km/h | 0 | 1,490 | Left 360 Mute |
| Furano | Morning Ribbon | Snowboard | 2:46 | 77 km/h | 0 | 1,260 | Frontside 360 Melon |
| Furano | Falcon Wall | Ski | 2:06 | 91 km/h | 0 | 1,520 | Back Flip |
| Furano | Falcon Wall | Snowboard | 2:23 | 85 km/h | 1 | 520 | Frontside 180 |
| Furano | Silent Birches | Ski | 5:27 | 73 km/h | 0 | 1,550 | Front Flip |
| Furano | Silent Birches | Snowboard | 4:18 | 77 km/h | 0 | 1,480 | Switch Front Flip |
| Niseko | Open Window | Ski | 2:49 | 75 km/h | 1 | 2,880 | Switch Front Flip |
| Niseko | Open Window | Snowboard | 2:53 | 77 km/h | 0 | 2,830 | Switch Backside 360 Indy |
| Niseko | Paper Birches | Ski | 2:12 | 74 km/h | 0 | 2,860 | Left 360 Mute |
| Niseko | Paper Birches | Snowboard | 1:53 | 79 km/h | 0 | 2,500 | Frontside 360 Melon |
| Niseko | Lantern Line | Ski | 1:42 | 86 km/h | 1 | 2,530 | Switch Front Flip |
| Niseko | Lantern Line | Snowboard | 1:45 | 84 km/h | 1 | 2,570 | Switch Back Flip |

Without tricks, the same rider finishes all twelve with 0 falls (physics only, run outside the browser). Furano lap times did not change when Niseko was added.

## Easy and hard, version 2

**Easy**

- **A second mountain.** Finding runs by least effort down real slopes gave rideable lines on the first try. All six Niseko combinations finished before any tuning.
- **The run map.** It needs only the route, so every run and any future mountain gets it for free.
- **Separate best scores.** Old Furano times are untouched because trick scores live beside them.

**Hard**

- **Adding tricks without touching the carve.** Version 1 was recorded first, and every change had to reproduce it exactly. That caught one slip: a speedometer fix that quietly altered turning.
- **Fair landings.** Early limits called nearly every landing on an even slope sketchy. The legs now absorb more, and what counts is how far off straight you are.
- **The ski hockey stop in powder.** Swinging the skis the wrong way threw the rider over. The stop now follows the edge you are already on.
- **Kickers next to trees.** Good take-offs led straight into trunks. Each one now clears its own landing.
- **Snow falling on snow.** White flakes against a white sky vanished. The storm had to get darker before it looked heavier.
- **A quiet storm.** Measured, the first storm sounded exactly like a clear day, because the wind skipped the muffling. Wind and snow are now several decibels softer until the cloud opens.
- **Riding in flat light.** With no sun there are no shadows. The snow is shaded gently towards the hidden sun, and the rider darkens the snow underneath.
- **Night lights at a steady cost.** More than fifty lamps would be far too slow one by one. They are added up once into a light map that snow, trees, rider, spray and flakes all read.
- **A chair at head height.** The first Niseko lift line crossed a hump by the night run start. Towers now grow until no chair skims the snow, on both mountains.

## Easy and hard, version 1

### What was easy

- **Elevation data.** GSI serves tiles openly to browsers and the height encoding is documented.
- **The map screen.** It is the real 3D mountain seen from the valley, so there was no second map to draw.
- **Adding runs.** Once one run worked, a route plus a few numbers gave grooming, tree clearing, poles, gate and stats.
- **Physics speed.** A full lap simulates in about a second, so tuning could be tested on every change.

### What was hard

- **Making edging feel like edging.** The first version turned the rider like a car. The fix was to treat the rider as a balancing pendulum over an edge, with lean, edge angle and slip as separate things. Carving, skidding and washing out then came from the same few forces.
- **Catching an edge fairly.** Braking could load the wrong edge and throw the rider for no visible reason. The brake now follows the turn you are already in, and light assist keeps you off the downhill edge.
- **Powder in trees.** The natural line crossed a 35° side slope. The run is reshaped more there than anywhere else.
- **Snow that is white but not blank.** Too much sun and it burns out, too little and it goes grey. Corduroy, sparkle, blue shade and long shadows had to be balanced together.
- **The edge of the world.** Forest stopped dead at the simulated area. Another ring of scenery trees and a matching far-forest shader hide it.
- **Camera in the forest.** Trees kept hiding the rider. The camera now closes in when it is tight, and boughs between you and the camera open up.
- **Falls.** The first crash slid at 60 km/h inside a white cloud. Friction went up and spray went down.
- **Ice you can see.** It looked like plain snow until it was made darker, bluer and glossier.
- **Strange swirls at the finish.** Ice streaks were measured from the top of each run, so they tangled where runs merge. Measuring from the base fixed it.
- **A phone-only blank map.** One browser dropped the 3D view behind the solid menu panel. A barely translucent panel fixed it.

## Not verified

- **Frame rate on real hardware.** Building was done on a machine with no graphics card. The game lowers its resolution if frames run slow, but nobody has timed it on a laptop or phone yet.
- **How it sounds to a person.** Loudness and frequency balance were measured. Nobody has listened.
- **How the controls feel in the hand.** The rides above were driven by code and scripted key presses. That includes every trick, and riding switch.
- **Real phones.** Phone layouts were checked in a desktop browser at phone sizes.
- **Cost of the open sky.** In a software renderer, the moment the cloud opens costs about a fifth more than Furano on the phone setting and a third more on High. Storm and night cost about the same as Furano.
- **Real-world accuracy.** Run lines, stats, tree cover, lifts and sun position are approximations.

## Ideas for next

- Race your own ghost
- Hakuba and Zao
- A combo bonus for linking tricks
