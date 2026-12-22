const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../core.js");

function makeStoredZip(files) {
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBytes = enc.encode(name);
    const body = data instanceof Uint8Array ? data : enc.encode(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(lh.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(8, 0, true);
    ldv.setUint32(18, body.length, true);
    ldv.setUint32(22, body.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    locals.push(lh, body);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(ch.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint32(20, body.length, true);
    cdv.setUint32(24, body.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centrals.push(ch);
    offset += lh.length + body.length;
  }
  const cdSize = centrals.reduce((s, a) => s + a.length, 0);
  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(8, files.length, true);
  edv.setUint16(10, files.length, true);
  edv.setUint32(12, cdSize, true);
  edv.setUint32(16, offset, true);
  const total = offset + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...locals, ...centrals, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

test("Bluetooth text parser supports m, cm, mm, ft-in, and rejects invalid readings", () => {
  assert.equal(G.parseBluetoothText("3.452 m").meters, 3.452);
  assert.equal(G.parseBluetoothText("D=345.2 cm").meters, 3.452);
  assert.equal(G.parseBluetoothText("DIST: 3452 mm\r\n").meters, 3.452);
  assert.ok(Math.abs(G.parseBluetoothText("11' 3.8\"").meters - 3.4493) < 0.001);
  assert.ok(Math.abs(G.parseBluetoothText("10 ft").meters - 3.048) < 0.001);
  assert.equal(G.parseBluetoothText("350", "cm").meters, 3.5);
  assert.equal(G.parseBluetoothText("0"), null);
  assert.equal(G.parseBluetoothText("-2.5 m"), null);
  assert.equal(G.parseBluetoothText("hello"), null);
  assert.equal(G.parseBluetoothText("abc123"), null);
  assert.equal(G.parseBluetoothText("xyz2.5 m"), null);
  assert.equal(G.parseBluetoothText("a1b2"), null);
  assert.equal(G.parseBluetoothText("123abc"), null);
  assert.equal(G.parseBluetoothText("DIST=3.452 m").meters, 3.452);
  assert.equal(G.parseBluetoothText("len: 345.2 cm").meters, 3.452);
});

test("Bluetooth binary BLE payload parser decodes Leica DISTO, Bosch MT, Nordic UART, and uint16-mm", () => {
  const leicaBuf = new ArrayBuffer(4);
  new DataView(leicaBuf).setFloat32(0, 4.275, true);
  const leica = G.parseBluetoothPayload(leicaBuf, { uuid: G.BLUETOOTH_PROFILES.leica.notify });
  assert.equal(leica.format, "leica-float32");
  assert.ok(Math.abs(leica.meters - 4.275) < 0.001);

  const boschBuf = Uint8Array.from(Buffer.from("c055100a086a00dcd7c13f4ed1c13fc6dcc13f3c", "hex"));
  const boschOptions = { uuid: G.BLUETOOTH_PROFILES.bosch.notify };
  const bosch = G.parseBluetoothPayload(boschBuf, boschOptions);
  assert.equal(bosch.format, "bosch-mt");
  assert.ok(Math.abs(bosch.meters - 1.5144) < 0.001);
  for (const state of [0x01, 0x11, 0x21, 0x58]) {
    const nonDistance = boschBuf.slice();
    nonDistance[3] = state;
    assert.equal(G.parseBluetoothPayload(nonDistance, boschOptions), null);
  }

  const asciiBytes = new TextEncoder().encode("L: 2.910 m\n");
  const uart = G.parseBluetoothPayload(asciiBytes, { uuid: G.BLUETOOTH_PROFILES.nordic.notify });
  assert.equal(uart.format, "ascii-ble");
  assert.equal(uart.meters, 2.91);

  const mmBuf = new Uint8Array(2);
  new DataView(mmBuf.buffer).setUint16(0, 3840, true);
  const mm = G.parseBluetoothPayload(mmBuf, { protocol: "uint16-mm" });
  assert.equal(mm.meters, 3.84);

  assert.equal(G.parseBluetoothPayload(new Uint8Array([0x00, 0x01])), null);
  assert.equal(G.parseBluetoothPayload(new Uint8Array(12), { protocol: "uint16-mm" }), null);
});

test("LiDAR sample OBJ extracts rotated room walls, doorway opening, and valid enclosed areas", () => {
  const scan = G.parseLidarScan(G.sampleLidarObj(), "sample-room.obj");
  assert.equal(scan.format, "obj");
  assert.ok(scan.rawCount > 500);
  const res = G.extractFloorPlanFromScan(scan);
  assert.equal(res.walls.length, 5);
  assert.equal(res.openings.length, 1);
  assert.equal(res.openings[0].type, "door");
  assert.equal(Math.abs(res.dominantAngleDeg), 14);
  assert.ok(Math.abs(res.wallHeight - 2.7) < 0.05);
  assert.deepEqual(G.validate({ walls: res.walls, openings: res.openings, furniture: [], measurements: [] }), []);
  assert.equal(G.planAreas({ walls: res.walls }).rooms.length, 2);
});

test("Binary little-endian PLY parser decodes Polycam-style vertex cloud into room walls", () => {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    for (const h of [0, 0.8, 1.5, 2.2, 2.6]) {
      pts.push([t * 5, t * 4, h]);
      pts.push([t * 5, 0, h], [t * 5, 4, h], [0, t * 4, h], [5, t * 4, h]);
    }
  }
  const cleanPts = pts.filter(([x, y]) => x === 0 || x === 5 || y === 0 || y === 4);
  const header =
    "ply\nformat binary_little_endian 1.0\nelement vertex " +
    cleanPts.length +
    "\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n";
  const hb = new TextEncoder().encode(header);
  const buf = new Uint8Array(hb.length + cleanPts.length * 15);
  buf.set(hb, 0);
  const dv = new DataView(buf.buffer);
  cleanPts.forEach(([x, y, z], idx) => {
    const off = hb.length + idx * 15;
    dv.setFloat32(off, x, true);
    dv.setFloat32(off + 4, y, true);
    dv.setFloat32(off + 8, z, true);
    buf[off + 12] = 200;
    buf[off + 13] = 220;
    buf[off + 14] = 240;
  });
  const scan = G.parseLidarScan(buf, "room.ply");
  assert.equal(scan.format, "ply");
  assert.equal(scan.rawCount, cleanPts.length);
  const res = G.extractFloorPlanFromScan(scan, { upAxis: "z" });
  assert.equal(res.walls.length, 4);
  assert.ok(Math.abs(res.bounds.width - 5) < 0.2);
  assert.ok(Math.abs(res.bounds.height - 4) < 0.2);
});

test("GLB parser applies node transform and extracts room dimensions", () => {
  const verts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    for (const h of [0.5, 1.3, 2.0]) {
      verts.push(t * 4, h, 0, t * 4, h, 3, 0, h, t * 3, 4, h, t * 3);
    }
  }
  const f32 = new Float32Array(verts);
  const binLen = Math.ceil(f32.byteLength / 4) * 4;
  const bin = new Uint8Array(binLen);
  bin.set(new Uint8Array(f32.buffer));
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [1, 0, 2] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: f32.length / 3, type: "VEC3" }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: f32.byteLength }],
    buffers: [{ byteLength: binLen }],
  };
  const enc = new TextEncoder();
  let jsonBytes = enc.encode(JSON.stringify(gltf));
  const jsonPad = Math.ceil(jsonBytes.length / 4) * 4;
  const jsonChunk = new Uint8Array(jsonPad).fill(0x20);
  jsonChunk.set(jsonBytes);
  const glb = new Uint8Array(12 + 8 + jsonChunk.length + 8 + bin.length);
  const dv = new DataView(glb.buffer);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, glb.length, true);
  dv.setUint32(12, jsonChunk.length, true);
  dv.setUint32(16, 0x4e4f534a, true);
  glb.set(jsonChunk, 20);
  const binOff = 20 + jsonChunk.length;
  dv.setUint32(binOff, bin.length, true);
  dv.setUint32(binOff + 4, 0x004e4942, true);
  glb.set(bin, binOff + 8);

  const scan = G.parseLidarScan(glb, "scan.glb");
  assert.equal(scan.format, "glb");
  const res = G.extractFloorPlanFromScan(scan);
  assert.equal(res.walls.length, 4);
  assert.ok(Math.abs(res.bounds.width - 4) < 0.25);
  assert.ok(Math.abs(res.bounds.height - 3) < 0.25);
});

test("Apple RoomPlan JSON and USDZ / USDA containers parse cleanly", () => {
  const roomPlan = {
    walls: [
      { dimensions: [6, 2.8, 0.13], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 1.4, 0, 1] },
      { dimensions: [4, 2.8, 0.13], transform: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 6, 1.4, 2, 1] },
      { dimensions: [6, 2.8, 0.13], transform: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 3, 1.4, 4, 1] },
      { dimensions: [4, 2.8, 0.13], transform: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1.4, 2, 1] },
    ],
    doors: [{ dimensions: [0.9, 2.1, 0.13], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.5, 1.05, 0, 1] }],
    windows: [{ dimensions: [1.4, 1.1, 0.13], transform: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 6, 1.45, 2, 1] }],
    objects: [{ category: { sofa: {} }, dimensions: [2.1, 0.85, 0.9], transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 0.425, 2.5, 1] }],
  };
  const rpScan = G.parseLidarScan(JSON.stringify(roomPlan), "CapturedRoom.json");
  assert.equal(rpScan.format, "roomplan-json");
  const rpRes = G.extractFloorPlanFromScan(rpScan);
  assert.equal(rpRes.walls.length, 4);
  assert.equal(rpRes.openings.length, 2);
  assert.equal(rpRes.furniture.length, 1);
  assert.equal(rpRes.furniture[0].type, "sofa");
  assert.deepEqual(G.validate({ walls: rpRes.walls, openings: rpRes.openings, furniture: rpRes.furniture, measurements: [] }), []);

  for (const surface of [...roomPlan.walls, ...roomPlan.windows, ...roomPlan.doors]) {
    surface.transform[13] -= 1.5;
    const flat = surface.transform;
    surface.transform = [0, 4, 8, 12].map(i => flat.slice(i, i + 4));
  }
  const shifted = G.extractFloorPlanFromScan(G.parseLidarScan(JSON.stringify(roomPlan), "CapturedRoom.json"));
  assert.ok(Math.abs(shifted.openings.find(o => o.type === "window").sill - 0.9) < 0.001);

  const usda = `#usda 1.0\ndef Mesh "Room" {\n point3f[] points = [(0,0.8,0),(4,0.8,0),(4,0.8,3),(0,0.8,3),(2,0.8,0),(2,0.8,3),(0,1.6,0),(4,1.6,0),(4,1.6,3),(0,1.6,3),(0,2.5,0),(4,2.5,3),(0,0,0),(4,0,3)]\n}`;
  const usdzValid = makeStoredZip([{ name: "room.usda", data: usda }]);
  const zScan = G.parseLidarScan(usdzValid, "room.usdz");
  assert.equal(zScan.format, "usdz");
  assert.equal(zScan.rawCount, 14);

  const usdzBinary = makeStoredZip([{ name: "room.usdc", data: "PXR-USDC\x00\x00\x00\x00" }]);
  const zBin = G.parseLidarScan(usdzBinary, "room-binary.usdz");
  assert.equal(zBin.ok, false);
  assert.equal(zBin.code, "binary-usdc");
});
