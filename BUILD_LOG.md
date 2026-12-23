# Build log

Physics numbers and trick scores throughout the game are **PLACEHOLDER – VERIFY**. They were tuned to look and behave plausibly, not measured on snow. Trail and lift names are real since version 3; what is still unconfirmed is listed below.

## Version 3: the real mountains, free ride

The invented runs of versions 1 and 2 are gone, and so are their built jumps. Each resort is now one connected mountain. Carving, tricks and braking did not change: the files that hold them are identical to version 2, and the recorded version 1 rides still replay exactly.

| | What | How it was checked |
|---|---|---|
| T1 | Trails, lifts, names, difficulty and boundary from OpenSkiData | Every trail and lift compared with the resort's own map, listed and approved before building |
| T2 | Snow surface for the whole mountain, built in sections around the rider; forest, lifts, junction signs, boundary ropes | Relief maps, screenshots at junctions, tests that sections join without a step |
| T3 | Free ride: any lift top, lift rides, base summary, timed single trails, new map | Played through in the real game at laptop and phone sizes |
| T4 | Furano | Test rides below, map compared side by side with the resort's |
| T5 | Niseko United, all four areas, storm, clear and night | The same |
| T6 | Speed, documents, publishing | Drawing cost compared with version 2, real key presses on the built site |

Version 2 is saved on the branch `saved/v2.0-tricks-niseko`.

### Test rides, version 3

A test rider steers itself down the real game physics, outside the browser, once on skis and once on a snowboard.

| Mountain | Gear | Lift tops | Ways through junctions | Different routes to a base | Timed runs |
|---|---|---|---|---|---|
| Furano | Ski | 9 of 9 | 193 of 195 | 44 of 44 | 27 of 29 |
| Furano | Snowboard | 9 of 9 | 191 of 195 | 44 of 44 | 26 of 29 |
| Niseko | Ski | 28 of 28 | 583 of 592 | 76 of 76 | 68 of 76 |
| Niseko | Snowboard | 28 of 28 | 585 of 592 | 76 of 76 | 72 of 76 |

All six bases were reached. What went wrong in the rest:

- **Junctions.** The test rider ran past a base at speed, overshot a tight bend, or slid off the narrow traverse near the top of Large and Dynamic in Niseko. A person can brake and take those turns. One way in Niseko is a nearly flat link.
- **Timed runs.** Most were slow starts on gentle trails (F2, F7, K1, Green, Crystal Garden, Namara), or the test rider falling or drifting off the trail (Ukairo, Junior, Unforgettable, Cruiser). Ritz Ski Run is a flat practice slope, so the game no longer offers a timed run there.
- **Flat stretches.** Some real links are flat, and a snowboard stops on them, as in life. The game then offers to walk you to the next downhill. Some routes above needed that.
- **Changed plans.** If the test rider missed a turn, it picked a new way down, sometimes to another base. A few falls into trees happened on the way.
- **Not on a long route.** Hinode Ski Run and Ritz Ski Run are short practice slopes. They were only ridden in the junction tests and timed runs.

### Not confirmed in version 3: PLACEHOLDER – VERIFY

**Furano** (checked against the 2023-24 map, the newest one that could be read)

- Codes confirmed by a second source: A1, B1, B2, C1, D1, D2, F1, F2, F4, F5, F6, F7, G1, G2, G3. Matched to the map by position only: **A2, A3, A4, C2, D3, E1, E2, F3, H1, K1, K2, K3, K4**.
- F2 and G3 have an ungroomed strip along one side on the resort map. The game grooms them fully.
- The start of F2 was moved onto the road seen in the aerial photo.

**Niseko** (checked against the 2026-27 map)

- **Stomping Ground** is probably the trail OpenStreetMap calls "Hanazono Park".
- **Shin Mori-no Gondola** and **Ace Quad #3** are new. Their lines follow the lifts they replaced.
- **Wonderland Chair A** is marked abandoned in OpenStreetMap but is on the resort map, so it is in.
- **Superstition** and **Zangi** did not connect to anything in the data. One unnamed link from the Country Road Chair was added, because the resort map shows them starting there.
- Which trails are floodlit was read from the yellow night markings on the resort map. Lamp positions are invented.
- The backcountry gates are missing, because no source gave their positions. Off-limits areas are ordinary ground outside the ropes here. **In real life they are closed and dangerous.**

**Both**

- Trail widths: measured on aerial photos, not surveyed.
- Unnamed links are ridden and drawn, but have no name on the map or signs.
- Lodges, lift station shapes, tree positions, snow depth, sun position.

**Left out:** Moiwa (a separate resort), closed lifts, Ace Pair #1, one unnamed line that looks out of bounds. Strawberry Fields and Blueberry Fields are not on the resort map, so they are forest without a sign.

### Drawing cost, version 3

Measured in a software renderer on a machine with no graphics card, so only the comparison with version 2 means anything.

| | Triangles | Time per picture |
|---|---|---|
| Version 2, High, Furano | 2.5 million | 1.8 s |
| Version 3, High | 1.2 to 1.8 million | 1.3 to 2.6 s |
| Version 3, Light | 0.8 to 1.2 million | 0.6 to 1.5 s |

High is about the same as before in most places and up to half as slow again in the worst ones. Physics and game logic take under a millisecond per frame.

### Easy and hard, version 3

**Easy**

- **The data.** OpenSkiData had nearly every named trail and lift on both mountains, with sensible lines.
- **Old physics on new ground.** The rider needed no change at all to go from six runs to 105 trails.

**Hard**

- **Lines are not places.** The data gives the middle of a trail and no width. Aerial photos gave the width and the gaps in the forest.
- **Joining it up.** Lines that meet on a map can miss by metres, cross without meeting, or run backwards. Some trails had to be turned round to match the resort map.
- **A mountain too big to hold.** The snow surface is built in small sections around you and dropped behind you. On a slow device you could outrun it and fall through, so the ground just ahead is now always built first.
- **Real flats.** An invented run always goes down. Real ones do not, and snowboards got stuck. Changing the ground or the physics would have been dishonest, so you walk, as you would there.
- **Buttons under thumbs.** On a phone, the lift button sat under the steering area and could not be tapped.
- **The view.** The far country took five million triangles. It is now drawn in tiles with less than a tenth of that, and looks the same.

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
- **Version 3 on real devices.** The mountain now loads while you ride. How smooth that is on a real laptop, phone or slow connection has not been timed.
- **How it sounds to a person.** Loudness and frequency balance were measured. Nobody has listened.
- **How the controls feel in the hand.** The rides above were driven by code and scripted key presses. That includes every trick, and riding switch.
- **Real phones.** Phone layouts were checked in a desktop browser at phone sizes.
- **Cost of the open sky.** In a software renderer, the moment the cloud opens costs about a fifth more than Furano on the phone setting and a third more on High. Storm and night cost about the same as Furano.
- **Real-world accuracy.** Trails and lifts follow open map data. Widths, tree cover, buildings, snow and sun position are approximations. Nobody has compared the game with the real slopes on site.

## Ideas for next

- Race your own ghost
- Hakuba and Zao
- A combo bonus for linking tricks
