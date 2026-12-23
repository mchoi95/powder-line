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

export const MOUNTAINS = [
  furano,
  { id: 'niseko', name: 'Niseko', region: 'Hokkaido, Japan' },
  { id: 'hakuba', name: 'Hakuba', region: 'Nagano, Japan' },
  { id: 'zao', name: 'Zao', region: 'Yamagata, Japan' },
];
