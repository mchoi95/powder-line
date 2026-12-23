// Mountain registry: where the elevation tiles are, the sun, the snow and the way each mountain is presented.
// Trails and lifts are not here: they are real ones, in src/data/trails (see tools/trails/build.py).
// Pixels are in the zoom-15 web-mercator grid, relative to `terrain.pxOrigin`.

const furano = {
  id: 'furano',
  name: 'Furano',
  region: 'Hokkaido, Japan',
  blurb: 'Dry inland powder, birch and fir, and the Tokachi range across the valley.',
  terrain: {
    pxOrigin: [29336 * 256, 11995 * 256],
    worldCenterPx: [1000, 1000],
    lat: 43.33,
    metresPerPx: 156543.03392 * Math.cos((43.33 * Math.PI) / 180) / 2 ** 15,
    core: {
      z: 15, x0: 29337, y0: 11997, nx: 6, ny: 4,
      // which source covers each tile, best first (rows north to south)
      layers: {
        dem5a_png: ['001111', '011111', '011111', '000000'],
        dem5b_png: ['011111', '000011', '000011', '000011'],
        dem5c_png: ['111000', '111110', '111110', '111110'],
      },
      fallback: { layer: 'dem_png', z: 14 },
    },
    mid: { layer: 'dem_png', z: 13, x0: 7333, y0: 2998, nx: 4, ny: 4 },
    far: { layer: 'dem_png', z: 11, x0: 1832, y0: 748, nx: 5, ny: 4 },
  },
  // Late January, about 08:50 local: first lift. PLACEHOLDER – VERIFY
  sun: { azimuth: 139, elevation: 16.5 },
  treeLine: [900, 1080], treeThin: 0.3, // metres: where the trees start to shrink and thin, and where only stunted ones are left; how much they thin
  up: 270, // compass direction at the top of the map, like the resort's own: you look at the mountain from the valley
  colors: { easy: '#38a85b', mid: '#2f86e6', hard: '#11161d' }, // the resort's own colours: green, blue, black
  first: 'K', // lift to start from on a first visit
  bases: { Furano: 'Furano side', Kitanomine: 'Kitanomine side' },
};

// Niseko: the same ground a storm later. All four linked areas on one mountain, with Mt Yotei across the valley.
const niseko = {
  id: 'niseko',
  name: 'Niseko',
  region: 'Hokkaido, Japan',
  blurb: 'Deep powder, birches buried in it, and Mt Yotei across the valley. Ride in the storm, under a clear sky or by floodlight.',
  terrain: {
    pxOrigin: [29185 * 256, 12054 * 256],
    worldCenterPx: [900, 760],
    lat: 42.86,
    metresPerPx: 156543.03392 * Math.cos((42.86 * Math.PI) / 180) / 2 ** 15,
    core: {
      z: 15, x0: 29185, y0: 12053, nx: 7, ny: 8,
      layers: { dem5c_png: Array(8).fill('1111111') },
      fallback: { layer: 'dem_png', z: 14 },
    },
    mid: { layer: 'dem_png', z: 13, x0: 7295, y0: 3012, nx: 7, ny: 5 }, // reaches across the valley to Mt Yotei
    far: { layer: 'dem_png', z: 11, x0: 1822, y0: 751, nx: 6, ny: 5 },
  },
  // Late January, about 13:30 local, so Yotei is lit from the side. PLACEHOLDER – VERIFY
  sun: { azimuth: 211, elevation: 23 },
  treeLine: [840, 1060], treeThin: 0.93,
  snowDepth: 0.57, // m of new snow off the groomers. PLACEHOLDER – VERIFY
  fresh: 0.06, // m on top of the groomers, fallen since the machines went through. PLACEHOLDER – VERIFY
  birch: 0.86, // share of birch in the forest
  load: 1, // how heavily the trees are plastered
  iceScale: 0.1,
  peak: { name: 'Mt Yotei', px: [4111, 2202], h: 1898 },
  up: 300,
  colors: { easy: '#38a85b', mid: '#e0413c', hard: '#11161d' }, // green, red, black
  first: 'King Gondola',
  bases: { Annupuri: 'Annupuri', Village: 'Niseko Village', Hirafu: 'Grand Hirafu', Hanazono: 'Hanazono' },
  weather: true, // storm with openings, clear, or night
};

export const MOUNTAINS = [
  furano,
  niseko,
  { id: 'hakuba', name: 'Hakuba', region: 'Nagano, Japan' },
  { id: 'zao', name: 'Zao', region: 'Yamagata, Japan' },
];
