# Build log

Physics numbers, slope stats and run names throughout the game are **PLACEHOLDER – VERIFY**. They were tuned to look and behave plausibly, not measured on snow.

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

## Automated test rides

Fixed 120 Hz physics, light assist, test rider with conservative speed limits. A person should beat these times.

| Run | Gear | Time | Top speed | Falls |
|---|---|---|---|---|
| Morning Ribbon | Ski | 2:42 | 73 km/h | 0 |
| Morning Ribbon | Snowboard | 2:57 | 73 km/h | 0 |
| Falcon Wall | Ski | 2:16 | 79 km/h | 0 |
| Falcon Wall | Snowboard | 2:27 | 84 km/h | 0 |
| Silent Birches | Ski | 5:45 | 53 km/h | 1 (hit a tree) |
| Silent Birches | Snowboard | 4:35 | 56 km/h | 1 (hit a tree) |

## What was easy

- **Elevation data.** GSI serves tiles openly to browsers and the height encoding is documented.
- **The map screen.** It is the real 3D mountain seen from the valley, so there was no second map to draw.
- **Adding runs.** Once one run worked, a route plus a few numbers gave grooming, tree clearing, poles, gate and stats.
- **Physics speed.** A full lap simulates in about a second, so tuning could be tested on every change.

## What was hard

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
- **How the controls feel in the hand.** The rides above were driven by code and scripted key presses.
- **Real phones.** Phone layouts were checked in a desktop browser at phone sizes.
- **Real-world accuracy.** Run lines, stats, tree cover, lifts and sun position are approximations.

## Ideas for next

- Move lift lines and lodge position into each mountain's data
- Race your own ghost
- Snowfall and flat-light days
