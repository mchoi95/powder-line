// Mountain registry. To add a mountain: add an entry with elevation tiles and routes
// (see README "Adding a mountain"). Entries without `terrain` show as "coming soon".
//
// Route points are pixels in the zoom-15 web-mercator grid, relative to `terrain.pxOrigin`.
// They were traced by hand over GSI elevation data for this game.

const furano = {
  id: 'furano',
  name: 'Furano',
  region: 'Hokkaido, Japan',
  blurb: 'Dry inland powder, birch and fir, and the Tokachi range across the valley.',
  terrain: {
    pxOrigin: [29336 * 256, 11995 * 256],
    worldCenterPx: [1000, 1230],
    lat: 43.33,
    metresPerPx: 156543.03392 * Math.cos((43.33 * Math.PI) / 180) / 2 ** 15,
    core: {
      z: 15, x0: 29338, y0: 11998, nx: 4, ny: 3,
      // which source covers each tile, best first (rows north to south)
      layers: {
        dem5a_png: ['1111', '1111', '0000'],
        dem5b_png: ['0001', '0001', '0001'],
      },
      fallback: { layer: 'dem_png', z: 14 },
    },
    mid: { layer: 'dem_png', z: 13, x0: 7333, y0: 2998, nx: 4, ny: 4 },
    far: { layer: 'dem_png', z: 11, x0: 1832, y0: 748, nx: 5, ny: 4 },
  },
  // Late January, about 08:50 local: first lift. PLACEHOLDER – VERIFY
  sun: { azimuth: 139, elevation: 16.5 },
  treeLine: [820, 1010], // metres: where the forest starts to thin, and where only stunted trees are left
  lifts: [
    { name: 'Valley chair', a: [1344, 1270], b: [720, 1181] },
    { name: 'North chair', a: [912, 1236], b: [891, 1086] },
    { name: 'Bowl chair', a: [905, 1266], b: [570, 1290] },
  ],
  base: [1375, 1285], lodge: [1392, 1262],
  // the opening view: camera, camera on a tall screen, what it looks at (metres from worldCenterPx)
  view: { eye: [3700, 1950, 740], tall: [4300, 2550, 740], at: [-90, 505, -70], focus: [150, 500, 60] },
  runs: [
    {
      id: 'mellow', color: '#43c08a', name: 'Morning Ribbon', // PLACEHOLDER – VERIFY
      kind: 'Mellow groomer', grade: 'Easy', snow: 'Fresh corduroy',
      text: 'Wide, rolling and freshly combed. Set an edge and let it run.',
      halfWidth: 21, groom: 1, ice: 0.12, flatten: 0.8,
      // side hits, clear of the carving line: [metres down, metres right of centre, height, ramp length, half width, kind]. PLACEHOLDER – VERIFY
      jumps: [[280, 11, 1.4, 11, 3.4], [740, -11, 1.9, 13, 3.8], [980, 11, 2.1, 14, 3.8], [1300, -9, 1.1, 13, 6, 'roll'], [1560, 11, 1.9, 13, 3.6]],
      route: [[705.0,1170.0],[719.5,1160.0],[736.6,1157.3],[753.8,1161.5],[771.0,1165.2],[788.3,1168.9],[805.3,1173.7],[822.0,1179.6],[838.5,1185.8],[855.1,1191.8],[872.0,1197.0],[888.5,1203.3],[903.3,1212.9],[917.3,1223.6],[934.2,1226.4],[951.3,1228.6],[966.2,1238.1],[980.5,1248.5],[994.9,1258.8],[1010.3,1267.4],[1026.8,1273.7],[1042.3,1282.0],[1059.5,1284.5],[1076.3,1279.1],[1093.2,1274.1],[1110.8,1272.6],[1128.4,1273.4],[1146.0,1274.7],[1163.7,1274.9],[1181.3,1273.9],[1198.8,1271.5],[1214.8,1264.5],[1228.0,1252.9],[1242.6,1243.0],[1259.4,1237.5],[1276.8,1235.0],[1294.2,1237.2],[1310.2,1244.9],[1325.0,1254.5],[1338.3,1265.9],[1349.4,1279.6],[1362.0,1292.0]],
    },
    {
      id: 'steep', color: '#ff5f4d', name: 'Falcon Wall', // PLACEHOLDER – VERIFY
      kind: 'Steep groomer', grade: 'Advanced', snow: 'Firm, with ice',
      text: 'A short roll-in, then the floor drops away. Scraped ice waits in the pitch.',
      halfWidth: 18, groom: 1, ice: 1, flatten: 0.75,
      jumps: [[300, 10, 1.5, 11, 3.4], [468, -9, 1.9, 13, 3.6], [690, 9, 1.5, 13, 3.6], [1170, -9, 2.2, 15, 3.8], [1240, 9, 0.9, 12, 5, 'roll']],
      route: [[880.0,1078.0],[875.7,1095.1],[879.6,1112.3],[889.0,1127.2],[904.8,1135.0],[922.0,1139.3],[939.4,1142.2],[957.0,1144.4],[974.3,1148.5],[991.4,1153.2],[1008.5,1157.7],[1026.0,1161.0],[1043.5,1163.8],[1060.6,1168.2],[1075.9,1177.1],[1089.9,1187.9],[1105.0,1197.3],[1120.4,1206.0],[1136.9,1212.5],[1154.3,1215.8],[1171.8,1218.7],[1188.8,1223.5],[1201.7,1235.3],[1211.7,1249.8],[1228.3,1254.9],[1244.7,1248.9],[1259.4,1239.1],[1276.4,1234.5],[1293.8,1237.3],[1309.7,1245.2],[1324.8,1254.4],[1338.2,1265.8],[1349.4,1279.5],[1362.0,1292.0]],
    },
    {
      id: 'powder', color: '#b79bff', name: 'Silent Birches', // PLACEHOLDER – VERIFY
      kind: 'Powder tree run', grade: 'Expert', snow: 'Deep and untouched',
      text: 'Open bowl, then birch and fir all the way to the valley floor.',
      halfWidth: 15, groom: 0, ice: 0, flatten: 0, groomFrom: 2560,
      jumps: [[320, 3, 1.7, 11, 4], [540, -3, 1.9, 11, 4], [720, 3, 2, 12, 4], [1270, 3, 2.3, 13, 4], [1500, -3, 1.9, 12, 4], [1720, 3, 1.9, 12, 3.8], [2440, 0, 1.7, 11, 3.8]],
      route: [[562.0,1304.0],[578.2,1297.4],[595.2,1293.9],[612.7,1292.4],[629.9,1289.7],[646.6,1284.5],[663.0,1278.6],[679.5,1272.8],[696.0,1267.1],[712.3,1261.0],[729.2,1256.9],[746.6,1258.5],[763.9,1261.1],[781.3,1262.1],[798.7,1263.4],[815.6,1267.7],[831.7,1274.4],[847.9,1281.0],[864.3,1287.1],[880.5,1293.5],[896.3,1300.9],[910.9,1310.5],[924.1,1322.0],[938.3,1332.0],[954.3,1339.0],[971.0,1344.1],[987.9,1348.6],[1004.9,1352.8],[1021.9,1356.6],[1039.3,1358.6],[1056.7,1359.3],[1074.1,1360.6],[1091.5,1362.4],[1108.9,1363.9],[1126.3,1365.3],[1143.8,1366.0],[1161.2,1367.0],[1178.4,1370.1],[1195.1,1375.1],[1211.7,1380.6],[1228.5,1384.8],[1245.9,1384.0],[1263.4,1383.4],[1280.8,1381.9],[1297.4,1376.9],[1309.6,1364.6],[1321.0,1351.4],[1332.3,1338.1],[1343.2,1324.4],[1353.1,1310.0],[1362.0,1295.0]],
    },
  ],
};

// Niseko: the same ground a storm later. Annupuri's east side, with Mt Yotei straight across the valley.
const niseko = {
  id: 'niseko',
  name: 'Niseko',
  region: 'Hokkaido, Japan',
  blurb: 'Snowing all night and still going. Birches buried in it, and Mt Yotei behind the cloud.',
  terrain: {
    pxOrigin: [29185 * 256, 12054 * 256],
    worldCenterPx: [1024, 896],
    lat: 42.86,
    metresPerPx: 156543.03392 * Math.cos((42.86 * Math.PI) / 180) / 2 ** 15,
    core: {
      z: 15, x0: 29187, y0: 12056, nx: 4, ny: 3,
      layers: { dem5c_png: ['1111', '1111', '1111'] },
      fallback: { layer: 'dem_png', z: 14 },
    },
    mid: { layer: 'dem_png', z: 13, x0: 7296, y0: 3013, nx: 6, ny: 4 }, // reaches across the valley to Mt Yotei
    far: { layer: 'dem_png', z: 11, x0: 1822, y0: 751, nx: 6, ny: 5 },
  },
  // Late January, about 13:30 local, so Yotei is lit from the side. PLACEHOLDER – VERIFY
  sun: { azimuth: 211, elevation: 23 },
  treeLine: [880, 1060],
  snowDepth: 0.57, // m of new snow off the groomers. PLACEHOLDER – VERIFY
  fresh: 0.06, // m on top of the groomers, fallen since the machines went through. PLACEHOLDER – VERIFY
  birch: 0.86, // share of birch in the forest
  load: 1, // how heavily the trees are plastered
  peak: { name: 'Mt Yotei', px: [4111, 2202], h: 1898 },
  lifts: [
    { name: 'Ridge gondola', a: [1412, 962], b: [742, 632] },
    { name: 'Lantern chair', a: [1398, 938], b: [1030, 806] },
    { name: 'Birch chair', a: [1226, 1168], b: [862, 938] },
  ],
  base: [1440, 936], lodge: [1452, 940],
  view: { eye: [2650, 1420, 1500], tall: [3500, 1900, 1750], at: [150, 560, 60], focus: [250, 560, 0] },
  runs: [
    {
      id: 'cruise', color: '#59b7f2', name: 'Open Window', // PLACEHOLDER – VERIFY
      kind: 'Flowing groomer', grade: 'Intermediate', snow: 'Combed, with new snow on top',
      text: 'Long, soft rollers pointed at Mt Yotei, and one steep drop. When the cloud opens, look up.',
      halfWidth: 22, groom: 1, ice: 0, flatten: 0.8, weather: { storm: 1, open: 'long' },
      jumps: [[250, 0, 0.8, 15, 10, 'roll'], [630, 11, 1.6, 12, 3.6], [760, -11, 1.8, 13, 3.6], [1010, 0, 0.9, 16, 10, 'roll'], [1190, 0, 0.8, 15, 10, 'roll'], [1420, 11, 1.8, 13, 3.8], [1560, -11, 1.9, 13, 3.8], [1745, 9, 1.7, 13, 4], [2250, 0, 0.9, 16, 10, 'roll'], [2510, 10, 1.7, 12, 3.8]],
      route: [[752.3,659.0],[764.9,671.3],[778.9,681.9],[793.8,691.2],[809.3,699.6],[825.0,707.5],[841.0,714.9],[857.1,722.1],[873.3,728.8],[889.7,735.1],[906.5,740.2],[923.8,743.6],[941.4,744.4],[958.8,742.7],[976.0,738.8],[992.9,733.9],[1009.8,729.1],[1027.0,725.3],[1044.4,723.1],[1062.0,722.4],[1079.6,722.8],[1097.2,723.7],[1114.7,724.7],[1132.3,725.6],[1149.9,726.5],[1167.4,727.7],[1184.9,729.9],[1202.1,733.2],[1219.2,737.6],[1235.9,742.9],[1252.5,748.8],[1268.8,755.4],[1284.8,762.8],[1300.3,771.2],[1315.0,780.7],[1329.1,791.2],[1342.6,802.5],[1355.7,814.3],[1368.3,826.5],[1380.4,839.3],[1391.8,852.7],[1402.2,866.9],[1411.3,881.9],[1419.2,897.6],[1426.2,913.8]],
    },
    {
      id: 'birch', color: '#c9a6ff', name: 'Paper Birches', // PLACEHOLDER – VERIFY
      kind: 'Deep powder birch run', grade: 'Expert', snow: 'Knee deep and still falling',
      text: 'Pillows, wind lips and white trunks. It is very quiet in here.',
      halfWidth: 15, groom: 0, ice: 0, flatten: 0, groomFrom: 1450, weather: { storm: 1, open: 'glimpse' },
      jumps: [[80, 0, 1.5, 11, 4], [440, 3, 1.9, 12, 4.2], [645, -3, 1.8, 12, 4], [900, 0, 1.2, 12, 6, 'roll'], [985, 3, 2, 12, 4.2], [1130, -3, 1.9, 12, 4.2], [1255, 3, 2, 12, 4.2], [1410, 0, 1.8, 12, 4.2]],
      route: [[849.3,968.4],[860.1,982.4],[871.9,995.7],[884.8,1007.8],[899.5,1017.8],[914.9,1026.6],[929.6,1036.5],[943.0,1048.0],[956.6,1059.4],[972.3,1067.4],[989.8,1070.5],[1007.5,1071.0],[1025.2,1071.2],[1042.9,1072.2],[1060.5,1074.8],[1078.0,1077.6],[1095.2,1081.6],[1111.8,1087.9],[1127.9,1095.2],[1143.9,1102.9],[1160.1,1110.3],[1176.4,1117.2],[1192.6,1124.4],[1208.8,1131.5],[1225.5,1137.5],[1242.2,1143.4]],
    },
    {
      id: 'night', color: '#ffc04d', name: 'Lantern Line', // PLACEHOLDER – VERIFY
      kind: 'Night run', grade: 'Intermediate', snow: 'Floodlit, snowing hard',
      text: 'Lamps down both sides, big flakes in the beams, and nobody else out.',
      halfWidth: 20, groom: 1, ice: 0.1, flatten: 0.78, weather: { storm: 1, night: 1 },
      jumps: [[110, 9, 1.6, 12, 3.6], [330, -9, 1.6, 12, 3.6], [470, 9, 1.9, 13, 3.8], [690, -10, 1.8, 13, 3.8], [880, 0, 0.8, 15, 9, 'roll'], [1070, 10, 1.8, 13, 3.8], [1220, -10, 1.7, 12, 3.8], [1370, 9, 1.8, 13, 3.8]],
      route: [[1014.5,768.6],[1032.1,770.2],[1049.8,771.4],[1067.5,771.6],[1085.2,771.8],[1102.7,774.4],[1119.5,779.9],[1135.7,787.1],[1151.6,794.8],[1167.5,802.7],[1183.3,810.7],[1199.1,818.7],[1214.7,827.1],[1229.8,836.3],[1244.3,846.4],[1258.7,856.8],[1273.7,866.2],[1289.7,873.7],[1306.2,880.2],[1322.6,886.9],[1338.9,893.9],[1355.2,900.7],[1371.8,907.0],[1388.5,912.9],[1405.3,918.6],[1422.1,924.0]],
    },
  ],
};

export const MOUNTAINS = [
  furano,
  niseko,
  { id: 'hakuba', name: 'Hakuba', region: 'Nagano, Japan' },
  { id: 'zao', name: 'Zao', region: 'Yamagata, Japan' },
];
